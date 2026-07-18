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

++++
I want to add functionality for the print heights button.
first if there are no participants listed for the event then have this button disabled
when the button is pressed we need to create and print a list
Our list is first divided into levels. So we check every level of the participants in the event.
eg we find all the Level 1 participants - give this a header of Level 1 and underneath it list the rider, the horse and the height of the horse.
do the same for all the levels that are participating in the event
then print the document

+++
in the participiants section where we are adding participiants we need to add in a Rider Number. The first participiant is assigned number 1 and each subsequent rider is assigned the next number. Each rider also needs to be assigned a classification of Individual or Pair. 
A new drop down list is added to the Participants section called 'Link Pair' - it is disabled by default.
If Pair is selected then the link Pair is enabled and it is populated with all the currently added participants (except the current one)
when a pair is linked both participants are updated to show they are linked together.
we need to add the ability to edit a participant where their horse, level or linked pair can be edited

++++
we need to create functionality for the 'Update scores' section.
when this button is pressed we need to go to a new page.
The page is going to be an area to update scores for the three phases.
so we need to have a pagination setup so we can move between the sections.
we need to detect for the event we are on what phases are available and only enable the pagination for the available phase.
we can just put in placeholders for the POR and MA sections for the moment as we dont have that functionality built.
In the PTV section lets create a layout with two columns. A narrow left column that lists all the obstacles in buttons. When the button is pressed we can have a scoring section for that obstacle on the right.
for the scoring section we need to to list all the riders grouped by level.
each rider will have a box to enter the score for that obstacle - the box should have validation to ensure only numbers are entered.
there should be a save scores button at the bottom of each onstacle.
when every rider has had a score recorded for them there should be a check indicator put on the obstacle button and it should have a subtle green highlight. if some scores have been entered but not all then the obstacle should have a subtle amber highlight. for no scores there should be a subtle red highlight. 
the scores are all stored in a database for future use.
we need to have similiar save validation as we have elsewhere in the app

+++
In the PTV scoring screen we have the obstacles listed on the left hand side of the screen.
Above the obstacle lets put a new heading called 'PTV Timings'
underneath that put a button called 'Timings'
when this is pressed the right hand side opens a screen for PTV timings
For each rider we need to be able to enter the time that they started the PTV and the time they completed the PTV.
The time need to be entered in a 24hr format eg 14:02 and it needs to be validated on key press
for each rider we need to be able to add in x amount of hold times. This can be a time number as well with the same validation: 00:05
we need to calculate the time to complete the course. so if they enter at 14:00 and complete at 14:30 but they have a hold of 02:00 and 03:00 then the time taken was (30 - 2 -3 = 00:25)
enforce the same saving functionality we have in the rest of the app

+++
in the scoring section under PTV Timings we need to calculate the score for the user time.
in event setup we just defined the time for each level
we need to show that time and calculate the difference in time between the time taken by the rider and the max time defined by the event.
if the user is over time then their score will be minus how many seconds the are over: eg Time take 33:00 Time expect 30:00 so 3 seconds over so they get -3 for this section.
we need to show this in the riders timing section

++++
we need to create the final results section
in this we divide the participiants by level.
we calculate the score by adding together their scores from each phase (we haven't yet built POR and MA but factor these into the future calculations of the score.) For the moment if POR and MA exist as part of the event - give each user 10 points.
for the PTV phase add together the participiants scores from each obstacle.
