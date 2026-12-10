"""Jobs: a list of steps run one after another (disc-probe, burning, small Python steps), with a log and progress."""

import codecs
import json
import os
import re
import secrets
import signal
import subprocess
import threading
import time

from .config import ANSI_RE, CD_WRITING_RE, Cfg, MAX_LOG_LINES, load_settings, save_setting


# ---------------------------------------------------------------- jobs

def _child_signals():
    """A server started in the background ignores Ctrl+C, and its children inherit that. disc-probe needs
    SIGINT to stop cleanly and keep what it has measured, so give the child the default behaviour back."""
    signal.signal(signal.SIGINT, signal.SIG_DFL)
    signal.signal(signal.SIGTERM, signal.SIG_DFL)


STEP_WEIGHT = {"burn": 10.0, "format": 8.0, "discprobe": 3.0, "plain": 0.3, "optional": 0.3, "func": 0.1}


class Job:
    """One task: a list of steps run one after another, with a log and progress."""

    def __init__(self, title, steps):
        self.id = secrets.token_hex(4)
        self.title = title
        self.steps = steps            # dicts: label, kind (discprobe|burn|format|plain|optional|func), argv or func
        self.status = "running"
        self.on_end = None            # called with the job when it ends (the burn history)
        self.started = time.time()
        self.lines = []
        self.base = 0                 # index of lines[0] within the whole log
        self.live = ""                # a line that keeps overwriting itself with \r
        self.step_index = 0
        self.step_fraction = None
        self.stage = ""
        self.eta = None
        self.started = time.time()
        self.ended = None
        self.proc = None
        self.cancelled = False
        self.lock = threading.Lock()

    # log ---------------------------------------------------------
    def add(self, text):
        text = ANSI_RE.sub("", text).rstrip()
        with self.lock:
            self.lines.append(text)
            if len(self.lines) > MAX_LOG_LINES:
                cut = len(self.lines) - MAX_LOG_LINES
                del self.lines[:cut]
                self.base += cut

    def snapshot(self, since):
        with self.lock:
            start = max(since - self.base, 0)
            lines = self.lines[start:]
            total = self.base + len(self.lines)
        n = max(len(self.steps), 1)
        frac = self.step_fraction
        # the whole job: steps weigh by how long they usually take (burning and blanking the most)
        w = [st.get("weight") or STEP_WEIGHT.get(st.get("kind"), 1.0) for st in self.steps] or [1.0]
        done = sum(w[:self.step_index])
        if self.status != "running":
            overall = 1.0 if self.status == "ok" else None
        else:
            overall = (done + (frac or 0) * w[min(self.step_index, len(w) - 1)]) / sum(w)
        step = self.steps[min(self.step_index, n - 1)]["label"] if self.steps else ""
        return dict(id=self.id, title=self.title, status=self.status, lines=lines, next=total,
                    live=ANSI_RE.sub("", self.live), progress=overall, step=step,
                    step_progress=(1.0 if self.status == "ok" else frac),
                    step_no=min(self.step_index + 1, n), steps=n, stage=self.stage, eta=self.eta,
                    elapsed=(self.ended or time.time()) - self.started)

    # run ---------------------------------------------------------
    def run(self):
        ok = True
        try:
            for i, step in enumerate(self.steps):
                if self.cancelled:
                    ok = False
                    break
                self.step_index, self.step_fraction, self.stage, self.eta = i, None, "", None
                self.add(f"=== [{i + 1}/{len(self.steps)}] {step['label']} ===")
                if step["kind"] == "func":
                    try:
                        step["func"](self)
                        code = 0
                    except Exception as e:  # noqa: BLE001 - shown to the user
                        self.add(f"Error: {e}")
                        code = 1
                else:
                    self.add("$ " + (step.get("show") or " ".join(step["argv"])))
                    start = len(self.lines)
                    code = self._run_process(step, i)
                    if step.get("cd_ways"):
                        code = self._cd_ways(step, i, code, start)
                    retry = step.get("retry")
                    # a known answer to a known failure: run again the way the tool itself suggests
                    if code != 0 and retry and not self.cancelled and any(re.search(retry["match"], ln) for ln in self.lines[start:]):
                        self.add(retry["note"])
                        self.add("$ " + " ".join(retry["argv"]))
                        code = self._run_process(dict(step, argv=retry["argv"]), i)
                        if code == 0 and retry.get("on_ok"):
                            retry["on_ok"](self)
                if code != 0 and step["kind"] != "optional":
                    self.add(f"Step failed (exit code {code}).")
                    ok = False
                    break
                self.step_fraction = 1.0
        finally:
            self.proc = None
            self.ended = time.time()
            self.status = "cancelled" if self.cancelled else ("ok" if ok else "failed")
            self.add({"ok": "Done.", "failed": "Stopped because of an error.", "cancelled": "Cancelled."}[self.status])
            if self.on_end:
                try:
                    self.on_end(self)
                except Exception as e:     # the history must never spoil a job
                    self.add(f"(Burn history not written: {e})")

    def _cd_ways(self, step, i, code, start):
        """CD: if the first way failed before writing anything, the next one is tried; the one that works is kept."""
        ways = step["cd_ways"]
        name = ways[0][0]
        k = 0
        while code != 0 and not self.cancelled:
            if any(CD_WRITING_RE.search(ln) for ln in self.lines[start:]):
                self.add(f"{name} failed while writing, so nothing else is tried: the disc may need blanking (CD-RW) or be spoiled (CD-R).")
                return code
            k += 1
            if k >= len(ways):
                self.add("No way of writing this CD worked on this drive.")
                return code
            name, argv = ways[k]
            self.add(f"{ways[k - 1][0]} did not start writing; trying {name}.")
            self.add("$ " + " ".join(argv))
            start = len(self.lines)
            code = self._run_process(dict(step, argv=argv), i)
        if code == 0 and name != step.get("cd_known"):
            writers = load_settings().get("cd_writer") or {}
            writers[Cfg.drive] = name
            save_setting("cd_writer", writers)
            self.add(f"This drive writes CDs with {name}; pictures and random discs are burned that way from now on.")
        return code

    def _run_process(self, step, i):
        env = dict(os.environ, PYTHONUNBUFFERED="1", DISCPROBE_PLAIN="1", TERM="dumb", LC_ALL="C.UTF-8")
        if step["kind"] == "discprobe":
            # disc-probe prints the lines meant for people (verdict, "Finished in", what to do next) only to a
            # reader; FORCE_COLOR says this pipe has one, like its own web page. The colour codes are stripped.
            env["FORCE_COLOR"] = "1"
        events = None
        if step["kind"] == "discprobe":
            # disc-probe writes structured progress (fraction, stage, seconds left) to this file
            events = os.path.join(Cfg.workdir, "jobs", f"{self.id}-{i}.jsonl")
            os.makedirs(os.path.dirname(events), exist_ok=True)
            env["DISCPROBE_EVENTS"] = events
            env["DISCPROBE_JOB"] = self.id
        try:
            proc = subprocess.Popen(step["argv"], cwd=step.get("cwd", Cfg.workdir), env=env,
                                    stdin=subprocess.DEVNULL, stdout=subprocess.PIPE,
                                    stderr=subprocess.STDOUT, start_new_session=True,
                                    preexec_fn=_child_signals)
        except OSError as e:
            self.add(f"Cannot start {step['argv'][0]}: {e}")
            return 127
        self.proc = proc
        stop = threading.Event()
        tail = None
        if events:
            tail = threading.Thread(target=self._tail_events, args=(events, stop), daemon=True)
            tail.start()
        # Like a terminal: a line ends at \n; \r starts it again from the left, so what stays is the text
        # after the last \r (a progress line that ends in "\r\n" is kept, not lost). Until the \n comes,
        # the line being redrawn is shown as the live line.
        buf = ""
        dec = codecs.getincrementaldecoder("utf-8")("replace")
        for chunk in iter(lambda: proc.stdout.read1(4096), b""):
            buf += dec.decode(chunk)
            while "\n" in buf:
                line, buf = buf.split("\n", 1)
                parts = [p for p in line.rstrip("\r").split("\r") if p.strip()]
                line = parts[-1] if parts else ""
                self.live = ""
                if line.strip() or (self.lines and self.lines[-1]):
                    self.add(line)
                self._parse_progress(step["kind"], line)
            parts = [p for p in buf.split("\r") if p.strip()]
            if parts and parts[-1] != self.live:
                self.live = parts[-1]
                self._parse_progress(step["kind"], self.live)
        buf += dec.decode(b"", final=True)
        parts = [p for p in buf.split("\r") if p.strip()]
        if parts:
            self.add(parts[-1])
        code = proc.wait()
        stop.set()
        if tail:
            tail.join(timeout=2)
        self.live = ""
        return code

    def _parse_progress(self, kind, line):
        if kind == "burn":
            c = (re.search(r"Wrote\s+(\d+)\s+of\s+(\d+)\s+MB", line)      # cdrdao
                 or re.search(r"Track\s+\d+:\s+(\d+)\s+of\s+(\d+)\s+MB written", line))   # wodim
            if c and int(c.group(2)):
                self.step_fraction = int(c.group(1)) / int(c.group(2))
                self.stage = "burning"
                return
            m = re.search(r"\(\s*(\d+(?:\.\d+)?)%\)", line)
            if m:
                self.step_fraction = float(m.group(1)) / 100
                self.stage = "burning"
                e = re.search(r"remaining\s+(\d+):(\d+)", line)
                self.eta = int(e.group(1)) * 60 + int(e.group(2)) if e else None
        elif kind == "format":
            m = re.search(r"(\d+(?:\.\d+)?)%", line)
            if m:
                self.step_fraction = float(m.group(1)) / 100
                self.stage = "blanking"

    def _tail_events(self, path, stop):
        pos = 0
        rest = b""
        while True:
            try:
                with open(path, "rb") as f:
                    f.seek(pos)
                    data = f.read()
                    pos = f.tell()
                rest += data
                *whole, rest = rest.split(b"\n")      # a line still being written waits for the next round
                for raw in whole:
                    try:
                        ev = json.loads(raw.decode("utf-8", "replace"))
                    except ValueError:
                        continue
                    self._event(ev)
            except FileNotFoundError:
                pass
            if stop.is_set():
                break
            stop.wait(0.5)

    def _event(self, ev):
        """disc-probe's structured events. Its "log" lines are printed on stdout too, so only what is not
        printed is added here: results with their verdict, errors, questions and steps."""
        kind = ev.get("type")
        if kind == "progress":
            fr = ev.get("fraction")
            self.step_fraction = None if fr is None else float(fr)
            self.stage = str(ev.get("stage") or "")
            self.eta = ev.get("eta_s")
        elif kind == "result":
            verdict = ev.get("verdict")
            text = f"Result ({ev.get('step', '')}): " + (str(verdict).replace("_", " ") if verdict else "done")
            if verdict == "unknown":
                text = f"Result ({ev.get('step', '')}) written"
            self.add(text + (f" -> {ev['path']}" if ev.get("path") else ""))
        elif kind == "step_result":
            self.add(f"{ev.get('name', 'step')}: {str(ev.get('verdict', '')).replace('_', ' ')}")
        elif kind == "step":
            self.stage = str(ev.get("name") or self.stage)
        elif kind == "stopped":
            self.add(f"Stopped early: {ev.get('reason', '')}")
        elif kind == "error":
            self.add(f"Error: {ev.get('message', ev.get('code', ''))}")
        elif kind == "ask":
            self.add(f"disc-probe asks: {ev.get('question', '')} (no answer from here: it takes "
                     f"{'yes' if ev.get('default', True) else 'no'} after 30 s)")

    def cancel(self):
        self.cancelled = True
        p = self.proc
        if not p:
            return
        try:
            os.killpg(p.pid, signal.SIGINT)      # like Ctrl+C: disc-probe keeps what it measured
        except OSError:
            return

        def harder():
            time.sleep(15)
            if p.poll() is None:
                try:
                    os.killpg(p.pid, signal.SIGTERM)
                except OSError:
                    pass
        threading.Thread(target=harder, daemon=True).start()


class Jobs:
    """Only one job at a time: they all share the drive."""
    lock = threading.Lock()
    current = None

    @classmethod
    def start(cls, title, steps, on_end=None):
        with cls.lock:
            if cls.current and cls.current.status == "running":
                return None
            job = Job(title, steps)
            job.on_end = on_end
            cls.current = job
        threading.Thread(target=job.run, daemon=True).start()
        return job


# ---------------------------------------------------------------- discs, files, geometry

def dp(*args):
    return [Cfg.python, "-m", "discprobe", *[str(a) for a in args]]


def dp_step(label, *args):
    return dict(label=label, kind="discprobe", argv=dp(*args), cwd=Cfg.discprobe)
