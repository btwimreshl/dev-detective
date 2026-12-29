# Dev-Detective | Sprint 03

A simple GitHub profile explorer built using HTML, CSS and JavaScript. It uses the GitHub REST API to search for users, display their profile information and explore their repositories.

## About the Project

The main idea behind this project was to understand how JavaScript works with external APIs and how data received from a server can be displayed dynamically on a webpage.

I used the native Fetch API, Promises and Async/Await to handle API requests and responses.

## Project Screenshots

![Dev detective Dashboard](docs/screenshot.jpg)

## Features

### Phase 1 – GitHub Profile Search
- Search for GitHub users using their username.
- Display profile picture, name, bio, join date and portfolio link.
- Show a loading indicator while fetching data.
- Display a User Not Found message for invalid usernames.

### Phase 2 – Repository Details
- Fetch repositories using the profile's `repos_url`.
- Display the five latest repositories.
- Open repository links in a new tab.
- Convert API dates into a readable date format.

### Phase 3 – Battle Mode
- Compare two GitHub users.
- Fetch both users' information using `Promise.all()`.
- Calculate the total stars from their repositories.
- Display the winner and loser based on their total stars.
- Handle ties when both users have the same number of stars.

## Technologies Used

- HTML5
- CSS3
- JavaScript (Vanilla JS)
- GitHub REST API
- Fetch API
- Async/Await and Promises

## Project Structure

```text
Dev-Detective/
│
├── index.html
├── styles.css
├── lib.js
├── app.js
├── tests.js
├── Prompts.md
└── README.md
```

## Running the Project

You can run the project locally using Python's HTTP server.

```bash
python3 -m http.server 8001
```

Then open:

`http://localhost:8001/`

An internet connection is required to fetch GitHub data.

## Testing

I tested the main features using different GitHub usernames and checked how the application behaves with invalid usernames and API errors.

The testing covered:
- Profile search and data display.
- Loading and error messages.
- Repository fetching and date formatting.
- Battle Mode and star comparison.
- Desktop and mobile layouts.

The JavaScript logic tests can also be run using:

```bash
node tests.js
```

## GitHub API

This project uses the official GitHub REST API.

- Profile endpoint: `https://api.github.com/users/{username}`
- Repository information is fetched using the `repos_url` returned by the profile API.

No API token is required for normal usage. GitHub applies rate limits to unauthenticated requests.

## What I Learned

While working on this sprint, I got practical experience with:

- Fetching data from external APIs.
- Working with JSON responses.
- Understanding asynchronous JavaScript.
- Using Promises and Async/Await.
- Handling API errors and loading states.
- Working with arrays and methods like `map()`, `sort()` and `reduce()`.
- Dynamically updating webpage content using JavaScript.

## Demo and Submission

- **GitHub Repository:** https://github.com/btwimreshl/dev-detective.git
- **Live Website:** https://dev-detective-five-chi.vercel.app/
- **QA Demo Video:** https://drive.google.com/file/d/11k2SjGNVQw_tS1DWrF4c54G3oNM1OJm2/view?usp=sharing

## Author

**Reshal Ibrahim**

Built as part of the Prodesk IT Sprint 03 assignment.