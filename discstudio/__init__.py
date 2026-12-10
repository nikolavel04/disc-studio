"""Disc Studio: a web front end for disc-probe. Pictures on the data side of CDs and DVDs.

The parts, from the bottom up (each one only uses the ones above it):

    config       paths, version, the command-line configuration, settings.json
    jobs         jobs: steps run one after another, with a log and progress
    discs        drives, disc capacity, unmounting, burning a DVD or a CD
    calibration  disc-probe geometries, gaps, the drive check
    colour       colour pictures and the light model for the preview
    discfiles    files on a picture DVD
    history      the burn history
    shortcuts    the applications menu, desktop and start at login
    examples     example pictures
    actions      what the browser can start, and what it is told
    server       the HTTP server and main()
"""
