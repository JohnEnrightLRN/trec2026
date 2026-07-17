always use #default_prompt.md as the base
I want to add a sqlite database to this application.
create a service that can then access the databse to add, remove or modify the entries

create a new data model called horseModel
it should contain the following fields: Name, legalName, DOB, Height, color(optional), medicalConditions(optional)

create a menu system in the app. It shoiuld contain: Home, Horse, Rider as the three main sections
use routes to navigate between the three sections

In the horse section use the horseModel to create a page to add a new horse, modify an existing horese or delete an existing horse.
have a button there to also show a table containing all the horses in the db

create a folder called shared
in this folder create a file called localText.ts
any text that is being used in the app should come from this file so that it can be localised in the future.
in the shared folder create a file called localStyles.scss that contains the app wide stylings for the application

create any buttons in a modern stylish format - create a professional styling for the buttons being created



+++++++++++++++++++++++++++++++++++++
I need to create an events area in the app.
the data model for the event should be:
name, eventDescription, dateOfEvent, location(text), location(google maps link - optional), type, eventlogo (similair to the rider picture)
we should be able to modify or delete an event.
the event can have up to 4 levels in it
we need to be able to add riders and a single horse for that rider. We should be able to assign each horse/rider combination to a level. They will then compete against other riders in that level.
The event can consist of between 1 and 3 phases:
Phase 1: POR (Parcours d'Orientation et de Regularite)
Phase 2: MA (Maitrise des Allures)
Phase 3: PTV (Parcours en Terrain Varie)
We need to be able to select one or three of these phases.
For this part of the development lets leave phase 1 and 2 as blank.
Phase 3 when selected we need to select x number of obstacles from the obstacles table. Lets put them all in a responsive grid that can select any of the obstacles. Lets have a nice select checkmark and highlight on the grid button and a count at the top of the screen to show the number selected. when the save is pressed we save those obstacles to phase three of the event. we should be able to modify the selected obstacles as required.
in the future we are going to need to enter a score for each of the obstacles that each rider achieved

+++++
in the events list section I want to remove the 'edit selected event' and 'delete selected event'
I want the buttons moved and renamed to 'Edit' and 'Delete'. Wehn the event is selected I want them to appear as a new line under that event - so they are part of the row but hidden. When they are pressed they open the relevant pages
I want to add extra buttons as well called 'Update Scores', 'Print Heights' and 'Final Results' - we will add functionality for these later.
