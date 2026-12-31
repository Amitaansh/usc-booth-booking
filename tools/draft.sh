#!/bin/sh
# Builds the clickable draft (sample companies, no server) into the folder given.
set -e; cd "$(dirname "$0")/.."; rm -rf "$1"; mkdir -p "$1"; cp -r public/. "$1/"; cp demo/demo.js "$1/"
sed -i 's/<meta name="portal" content="live">/<meta name="portal" content="demo">/; s#<title>.*</title>#<title>ICF booth portal draft</title>#' "$1/index.html"
sed -i 's#<meta name="robots" content="noindex">#<meta name="claude:search" content="Clickable draft of the booth selection portal for the NUS ECE Internship and Career Fair 2027. Sign in as a sample company, pick a booth on a flat floor plan, see it in a 3D model of the EA Atrium and hold to confirm, or use USC login to see bookings, companies, opening times and the floor plan editor. All companies and bookings shown are samples.">#' "$1/index.html"
