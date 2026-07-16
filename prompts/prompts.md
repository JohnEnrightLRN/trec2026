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