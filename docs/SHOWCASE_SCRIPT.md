# A one-minute tour of Hamomo

Open the [static demo](https://lixiaonan354-lang.github.io/hamomo/) in a fresh browser profile. Select Campus AI when the cue arrives. No external site, test account or key is needed. Tell viewers that this walkthrough uses simulated data.

## A shorter phone walkthrough

[Open the galaxy directly](https://lixiaonan354-lang.github.io/hamomo/#sky) or use [this QR code](images/galaxy-qr.png). Pan past the edge a few times to show parallax. Hold for half a second, move the lens over the core and release. Search for `6` to follow a connection, then for `17` to contrast it with an unconnected citizen. Open the sparkle menu to replay a discovery. Tap the zoom level to return home and the back arrow to reach the Launchpad.

## Sixty-second storyboard

| Time    | On screen                                                                                                           | Suggested narration                                                                      |
| ------- | ------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------- |
| 0–4 s   | Hold on the light Launchpad. Follow the portraits orbiting the spiral.                                              | “What might a student experience on a crowded commute?”                                  |
| 4–9 s   | Enter 10k Society. Expand the galaxy and change the grouping from visual taste to network. Let each cluster settle. | “Each point is a different profile, with its own device, connection and patience.”       |
| 9–15 s  | Return to the spiral, pick a star and reveal its profile. Close the inspector and return to the Launchpad.          | “Here’s one person in that crowd. We can follow the same profile through the test.”      |
| 15–22 s | Launch Campus AI. Hold on cohort alignment, the status pill and the first browser cards.                            | “For this demo, sample browser steps stand in for a local Chromium run.”                 |
| 22–30 s | Keep the waveform and findings together. Follow the latency spike and wait for a quote to arrive.                   | “Watch the error rate and P95 rise together. Which people might stop trying?”            |
| 30–39 s | Open the discussion, translate the feed, then inspect an author. Return to the post with a linked issue.            | “These reactions are generated from the signals. They tell us what to investigate next.” |
| 39–46 s | Open QA-01. Hold on the measured width mismatch, copy the CSS and turn on its simulation.                           | “A narrow display loses part of the lesson grid. Here is a concrete change to retest.”   |
| 46–53 s | Move to the readiness dial. Compare the baseline and quick wins. Highlight remaining blockers.                      | “Predict the effect before scheduling work. The original measurements are preserved.”    |
| 53–58 s | Switch language, open Export and reveal the printable report.                                                       | “Share the evidence, a proposed fix and a verification step in the reader's language.”   |
| 58–60 s | Return to the Launchpad in the dark theme. Rest on the galaxy.                                                      | “Fix it, then rerun the test.”                                                           |

The built-in four-step Guided tour offers a shorter route through the same concepts. It waits for the presenter and advances through live stages as the demo runs. For a phone demonstration, use the [QR code](images/demo-qr.png).

## Explore a citizen on a phone

Start with all 10,000 citizens. Open the galaxy from the Launchpad, pinch to zoom and search for `6`. Wait for six beams, tap a neighbor and follow the connection back. Search for `17` to see a solitary profile. The sparkle menu keeps discoveries and provides hints. Tap the compass to return to the overview.

In the full service, edit a profile and enter “Quiet, very curious, waits at most 5 seconds.” Analyze the description, review the highlighted traits and save. Reopen the same ID, verify the change and restore the default. On the static showcase, changes stay in the browser.

For a live walkthrough, enter an authorized public website, leave product type on automatic and confirm permission. Inspect the evidence for the audience choice, then launch a single inspection or add a two- or fifteen-minute observation. A timed observation checks the same URL at the beginning, midpoint and end. Show successful loads, actual timestamps and missing evidence before discussing the synthetic audience.

## Optional audience and evidence demonstration

On a phone, tap **1** under the audience slider and drag to **7**. Open **10k Society** to show the seven selected stars. Drag toward 2,350, switch to **Fine** and adjust to 2,357. Tap **Full** to keep that value on the full scale. Return to the Launchpad and point to the matching number in the heading. For the exact same example without dragging, enter `2357`.

Choose **Try an example**, type `2357` in the audience field and press the up arrow. Open **Matched terms**, change one role manually, then turn **Auto apply** back on. Press `/` to search the directory. The selected count travels to the demo, while the scenario supplies its own fictional audience preferences. Use a fresh tab to start the 10,000-profile storyboard.

In a local demonstration, upload a trusted HTML fixture and inspect **What was checked**. Point to the browser records and explain why a prototype has no release score. The optional [scoring walkthrough](SCORING.md) covers local interaction evidence, the load requirement, and how projections differ from measurements.

## Screenshot list

Capture at 1440 × 930 after fonts load. Leave the browser chrome and cursor outside the frame and use only the fictional scenarios. These are application captures.

| Frame    | Cue                                            | File                                                        |
| -------- | ---------------------------------------------- | ----------------------------------------------------------- |
| Opening  | Unused Launchpad with both scenario cards      | [English](images/launch.jpg) · [中文](images/launch-zh.jpg) |
| Galaxy   | Dark theme, all citizens                       | [Society](images/society.jpg)                               |
| Grouping | Expand and select Aesthetic                    | [Six clusters](images/sky.jpg)                              |
| Peak     | Around 10.8 seconds after launch               | [Mission Control](images/mission.jpg)                       |
| Voices   | Open the first linked comment                  | [Society discussion](images/plaza.jpg)                      |
| Patch    | QA-01 expanded with the CSS visible            | [Fix plan](images/fix.jpg)                                  |
| Decision | Simulate quick wins with the baseline retained | [Verdict](images/verdict.jpg)                               |

## Recording notes

Use a stable 60 Hz display or a stepped screen capture. Keep one deliberate pointer movement per action and hold long enough for the numbers to settle. Preserve the simulated-data badge. Avoid rapid zooms, external overlays on controls and hard cuts during the test. The sample can play silently.

For engineering interviews, follow the demo with a real local run. Build the repository, run `npm run test:smoke` and show the recorded steps and JPEG size. Use [the benchmark protocol](BENCHMARKS.md) for the separate two-minute loopback result.
