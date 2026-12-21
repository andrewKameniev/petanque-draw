# Grand Round Robin

Choose **Grand Round Robin** in tournament setup and select **Generate matches**. Every pair of teams has one match. Teams arrange when to play over the tournament period, such as a month.

While the tournament is open, the owner or an admin can select **Refresh roster** under **Portal synchronization** in the Teams tab. Enter the Portal tournament ID the first time if it was not linked during setup. The refresh adds new registrations and schedules each new team against every remaining team. It removes participants whose registration IDs disappeared from the Portal export and deletes their fixtures. Before any removal, the organizer must confirm a dialog listing the participants to remove and any affected results. Canceling leaves the tournament as it was. Manually added teams without a Portal registration ID stay on the roster.

The Matches tab lists the entire schedule. The participant and opponent lists are alphabetical and show the captain’s surname and first name for doubles and triples. Selecting a participant enables the opponent list, which only includes teams they are scheduled to play. Organizers and scorers can enter or correct any result while the tournament is open. Scores have a fixed maximum of 13 points. Each save completes that match and updates the standings using the [Round Robin tie-breaks](./groups.md#ranking-within-group). The public link shows the match list and standings as results are saved.

The Table tab opens in **Compact** view. **Full** shows a head-to-head matrix with one column per opponent and each score from the row team’s perspective. Both views show the player or captain’s avatar. The full view puts the surname and first name on separate lines.

The organizer finishes the tournament manually. Only saved results count in the final standings. Reopening makes scores editable again and keeps all saved results.

The fixture list uses `games[0]` for compatibility with the existing match storage and public projection. The format uses `system: grandRoundRobin` and leaves `roundIsActive` off throughout play. Additions append new slots. Removals compact the roster and fixture list in one write. Roster refreshes and score edits advance the root-level `portalRosterRevision` marker so Firebase rejects stale changes, including a removal confirmed after a concurrent score edit. The marker stays out of the public projection.
