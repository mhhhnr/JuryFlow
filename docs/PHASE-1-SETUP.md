JuryFlow Phase 1: setup steps to run on YOUR computer
=====================================================

The hackathon needs proof that the Amplify skill was installed in the AWS Agent
Toolkit and used to build and deploy the app. That has to happen on your
machine with your AWS account, so these steps are yours to run.
Take a terminal screenshot after every step (you need them for your article).

Commands below come from the AWS Amplify docs page "Deploy with AI coding
agents". The Amplify CLI is new, so if any command differs, trust the docs.

STEP 1. Prerequisites
---------------------
- An AWS account with credentials configured (aws configure).
- AWS CLI installed. Check that the Amplify subcommand exists:

    aws amplifygen3 help

  You should see a list that includes create and deploy.
  If the command is not found, update your AWS CLI to the latest version.
- Node.js 20 or newer, and git.

STEP 2. Install the Amplify skill (compliance proof #1)
-------------------------------------------------------

    aws agent-toolkit add-skill --skill-name aws-amplify

Restart your coding agent (Claude Code, Kiro CLI, etc.) so it loads the skill.
Screenshot the install output.

STEP 3. Put the project on GitHub
---------------------------------
Copy the juryflow folder to your computer, then:

    cd juryflow
    git add -A
    git commit -m "Phase 1: foundation, layout and navigation"
    git remote add origin https://github.com/YOUR-USERNAME/juryflow-hackathon-management.git
    git push -u origin main

(Create the empty repository on GitHub first. If your branch is called master,
use: git branch -M main)

STEP 4. Run it locally once
---------------------------

    npm install
    npm run dev
    npm test

Open http://localhost:3000, click Organizer and Judge, and check both
workspaces. npm test should show all tests passing.

STEP 5. Create and deploy with Amplify (compliance proof #2, #3, #4)
--------------------------------------------------------------------
Open your coding agent inside the juryflow folder and ask it:

    Deploy my app to Amplify and give me the preview URL.

This makes the agent USE the skill, which is what the organizers want to see.
It will run commands like these (you can also run them yourself):

    aws amplifygen3 create --name juryflow
    aws amplifygen3 deploy

create writes amplify.jsonc into the project. Commit that file.
Do NOT commit .secrets/ or amplify.local.json (already in .gitignore).

deploy goes to the "preview" environment and prints a URL.
Deploying to production needs: aws amplifygen3 deploy --env production
(the skill will ask for your yes first).

Screenshot: the agent using the skill, the deploy output, and the public URL
opened in a browser.

STEP 6. Check the deployed site
-------------------------------
Open the URL in a private window (not logged in to anything). The login page
should load and both preview workspaces should work. Phase 1 milestone is met
when this public URL works.

Notes
-----
- Do not mix different Amplify generation workflows (Gen 2 vs the amplifygen3
  commands above) without checking compatibility.
- Keep usage small and watch AWS billing; the free tier does not cover
  every AWS service.
