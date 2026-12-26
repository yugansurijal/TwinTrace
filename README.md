<div align="center">

<img src="assets/twintrace-logo-white.png" alt="TwinTrace logo" width="600">


### Your Data. Your Privacy. Your Right.

A cybersecurity tool that uncovers hidden personal data leakage in web applications.

![Status](https://img.shields.io/badge/Status-Prototype-blue)
![Domain](https://img.shields.io/badge/Domain-Cybersecurity-red)
![Focus](https://img.shields.io/badge/Focus-Digital_Privacy-green)

![React](https://img.shields.io/badge/React-20232A?logo=react&logoColor=61DAFB)
![Node.js](https://img.shields.io/badge/Node.js-339933?logo=nodedotjs&logoColor=white)
![Express](https://img.shields.io/badge/Express.js-000000?logo=express&logoColor=white)
![Playwright](https://img.shields.io/badge/Playwright-2EAD33)
![Vite](https://img.shields.io/badge/Vite-646CFF?logo=vite&logoColor=white)

[Overview](#overview) •
[Features](#key-features) •
[How It Works](#how-it-works) •
[Tech Stack](#tech-stack) •
[Roadmap](#roadmap)

</div>


---

## Overview

**TwinTrace** is a digital privacy auditing tool that detects potentially unauthorized sharing of personal information within web applications. It acts as a digital watchdog, revealing hidden data transfers to promote transparency and trust.

## The Problem

People share personal information such as email addresses and phone numbers online every day, often without knowing:

- Where their information goes
- Who receives it
- Whether it is shared without permission
- How websites hide these data transfers

## Our Solution

Instead of only searching for visible personal information, TwinTrace uses **differential testing**. It runs multiple controlled sessions with different synthetic data and compares the network activity. This helps identify suspicious transfers, even when the data is encoded or obfuscated.

## Key Features

| Feature | Description |
|---|---|
| **Data Leakage Detection** | Identifies potentially unauthorized personal data transfers |
| **Automated Testing** | Performs controlled browser experiments |
| **Network Analysis** | Monitors outgoing network requests |
| **Hidden Data Detection** | Helps identify transformed or obfuscated data flows |
| **Privacy Reporting** | Presents clear, understandable audit results |
| **Synthetic Data Testing** | Uses dummy data instead of real personal details |

## How It Works

```mermaid
flowchart LR
    A[Generate dummy data] --> B[Interact with website]
    B --> C[Monitor network traffic]
    C --> D[Compare sessions]
    D --> E[Identify suspicious transfers]
    E --> F[Generate audit report]
```

## Audit Results

| Result | Meaning |
|:---:|---|
| ✅ **PASS** | No unauthorized data transfer detected during testing |
| ❌ **FAIL** | Evidence of an unauthorized data transfer detected |
| ⚠️ **UNCERTAIN** | Further investigation is required |
## The Four-Run Test

| Run | Test Data | Purpose |
|---|---|---|
| A1 | Email A, Phone A | Records the starting behaviour |
| A2 | Email A, Phone A again | Finds random changes |
| B | Email B, Phone A | Shows what depends on the email |
| C | Email A, Phone B | Shows what depends on the phone |

If network data changes only when the email or phone changes, it depends on that value.

## Demo Scenarios

| Version | Behaviour | Expected Result |
|---|---|:---:|
| Leaky | Sends a scrambled email to an unapproved destination before submission | ❌ FAIL |
| Fixed | Sends data only to approved destinations | ✅ PASS |
| Noisy | Also sends a random value | ⚠️ UNCERTAIN |

## Approved Data Flows

| Data | Approved Destination |
|---|---|
| Email | Mail service |
| Phone | SMS service |

An **Influence Map** shows which data affects which destination and field.

## Limitations

- The MVP tests only the built-in demo signup form.
- It cannot see how a company's server shares data later.
- It tests only the actions included in the script.
- A PASS result does not guarantee that an application is completely safe.

## Business Model (Planned)

- **Free:** Manual tests for students
- **Team:** Automated checks before each release
- **Agency:** Testing across multiple client projects
- **Setup Service:** Help with configuration and reports
## Tech Stack

| Layer | Technology |
|---|---|
| Frontend | React, Vite |
| Backend | Node.js, Express.js |
| Browser Automation | Playwright |

## Run locally

Requirements: Node.js 20 or newer.

```sh
npm install
npx playwright install chromium
npm run dev
```

The web app serves two pages from one Vite project: the controlled signup
fixture at `http://127.0.0.1:5173` and the TwinTrace workspace at
`http://127.0.0.1:5173/app.html`. The API listens at `http://127.0.0.1:4000`.
Run the backend tests with `npm test --workspace=server` and build the frontend
with `npm run build --workspace=client`.

## Applications

- Web application security testing
- Personal data privacy auditing
- Third-party data sharing analysis
- Privacy-focused software development
- Digital safety awareness

## Project Status

TwinTrace is a **proof-of-concept prototype** that demonstrates personal data leakage detection in controlled testing environments.

The workspace adds user accounts and project organisation, backed by the Express API (`server/workspace.js`). Experiments run on demand; results are not persisted as run history and there is no report export.

## Roadmap

- [ ] Real-world website privacy auditing
- [ ] Browser extension integration
- [ ] Interactive data flow visualization
- [ ] Support for more personal information types
- [ ] Automated privacy reports
- [ ] Integration with security testing pipelines

## Ethical Use

TwinTrace is intended for **defensive cybersecurity, authorized testing, and privacy protection** only. It uses synthetic personal information to minimize privacy risks during testing.

## Our Vision

A digital world where people have greater transparency, awareness, and control over their personal information.

---
## In Simple Language

## Features 
- Protect your personal data from leak and spread. <br>
- Identify which type of data is taken by the websites. <br>
- Warns you about abnormal things form the website. <br>

## why TwinTrace
- It protect and warns you. Preventing the data leak and data selling.
- It let now which type of data is access by the websites and it is safe to login or not.
- Easy to use and the extenstion make it more accessable in the use of dayilylife.
- Protect your personal data and find which type of data is taken by the webpages before you login the page.

<div align="center">

**TwinTrace: Because what happens to your data should never be a secret.**

</div>
