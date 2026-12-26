/**
 * Centralized tour configuration for TwinTrace's existing modules.
 * Written in very simple, everyday words so anyone can understand it easily.
 * Every selector targets a stable [data-tour="..."] attribute.
 */

export const TOURS = [
  {
    id: "quick-demo",
    title: "5-Minute Demo Walkthrough",
    description: "A simple step-by-step guide showing how TwinTrace works and what to click.",
    route: "/app",
    steps: [
      {
        element: '[data-tour="dashboard-stats"]',
        popover: {
          title: "1. What TwinTrace Does",
          description:
            "TwinTrace checks if a website secretly shares your email or phone number. It fills out a form 4 times using fake details and watches where the data goes.",
          side: "bottom",
          align: "start"
        }
      },
      {
        element: '[data-tour="verdict-chart"]',
        popover: {
          title: "2. Three Simple Results",
          description:
            "PASS means data only went to allowed places. FAIL means data leaked to an unallowed place, even if it was hidden. CANNOT DECIDE means the site acted randomly or blocked the test.",
          side: "top",
          align: "start"
        }
      },
      {
        element: '[data-tour="nav-projects"]',
        popover: {
          title: "3. Open Projects to Run a Test",
          description:
            "Click Projects here, open a project, and run a test: Leaky gives FAIL (catches a secret leak), Fixed gives PASS (safe), and Noisy gives CANNOT DECIDE (random noise).",
          side: "right",
          align: "center"
        }
      },
      {
        element: '[data-tour="recent-activity"]',
        popover: {
          title: "4. See the Proof",
          description:
            "Click any finished test here to see the 4 runs side by side, whether the leak came from the browser or the server, and the exact message that was sent.",
          side: "top",
          align: "start"
        }
      },
      {
        element: '[data-tour="nav-lab"]',
        popover: {
          title: "5. Check Login Links & Save Reports",
          description:
            "Click Authentication Lab here to paste a Google login link and see what it asks for. Then click Reports below to download your results as JSON or PDF.",
          side: "right",
          align: "center"
        }
      }
    ]
  },
  {
    id: "dashboard",
    title: "Dashboard & Workspace Tour",
    description: "Learn what each part of the main screen shows and how to move around.",
    route: "/app",
    steps: [
      {
        element: '[data-tour="sidebar-nav"]',
        popover: {
          title: "Main Menu",
          description:
            "Use this menu to jump between your Dashboard, Projects, Authentication Lab, Experiment History, Reports, and Settings.",
          side: "right",
          align: "start"
        }
      },
      {
        element: '[data-tour="dashboard-stats"]',
        popover: {
          title: "Quick Numbers",
          description:
            "See how many projects you made, how many tests finished, and how many passed or failed.",
          side: "bottom",
          align: "start"
        }
      },
      {
        element: '[data-tour="verdict-chart"]',
        popover: {
          title: "Result Chart",
          description:
            "Shows your PASS, FAIL, and CANNOT DECIDE results at a glance. TwinTrace never guesses when results are unclear.",
          side: "top",
          align: "start"
        }
      },
      {
        element: '[data-tour="recent-activity"]',
        popover: {
          title: "Latest Tests",
          description:
            "Click any test in this list to see which websites received the fake email or phone number.",
          side: "top",
          align: "start"
        }
      },
      {
        element: '[data-tour="help-launcher"]',
        popover: {
          title: "Help & Guided Tours",
          description:
            "Click here anytime to reopen the welcome guide or replay a tour for any page.",
          side: "bottom",
          align: "end"
        }
      }
    ]
  },
  {
    id: "projects",
    title: "Project Management",
    description: "Keep your privacy tests organized in folders called projects.",
    route: "/app/projects",
    steps: [
      {
        element: '[data-tour="projects-create"]',
        popover: {
          title: "Create a Project",
          description:
            "Click here to make a new project folder for the website or signup form you want to test.",
          side: "bottom",
          align: "start"
        }
      },
      {
        element: '[data-tour="projects-list"]',
        popover: {
          title: "Your Projects",
          description:
            "Click any project to see its past tests or start a new 4-run check.",
          side: "top",
          align: "start"
        }
      }
    ]
  },
  {
    id: "lab",
    title: "Authentication Lab & Inspector",
    description: "Check Google login links and test different ways people sign in.",
    route: "/app/lab",
    steps: [
      {
        element: '[data-tour="permission-inspector"]',
        popover: {
          title: "Google Login Link Checker",
          description:
            "Paste a Google login link here to see what data the app is asking for in plain words, without opening or saving the link.",
          side: "bottom",
          align: "start"
        }
      },
      {
        element: '[data-tour="lab-scenarios"]',
        popover: {
          title: "Different Login Tests",
          description:
            "Test how password signups, Google login, magic links, text codes, and passkeys handle your data.",
          side: "top",
          align: "start"
        }
      }
    ]
  },
  {
    id: "history",
    title: "Experiment History",
    description: "Look back at all your past tests and filter them.",
    route: "/app/experiments",
    steps: [
      {
        element: '[data-tour="history-list"]',
        popover: {
          title: "All Past Tests",
          description:
            "Find any test you ran before and open it to view every captured request.",
          side: "top",
          align: "start"
        }
      }
    ]
  },
  {
    id: "reports",
    title: "Audit Reports",
    description: "Download your test results as JSON or PDF files.",
    route: "/app/reports",
    steps: [
      {
        element: '[data-tour="reports-list"]',
        popover: {
          title: "Save Your Results",
          description:
            "Click to download a neat PDF summary or a JSON data file for any finished test.",
          side: "top",
          align: "start"
        }
      }
    ]
  },
  {
    id: "settings",
    title: "Account Settings",
    description: "Check your account info and change your password.",
    route: "/app/settings",
    steps: [
      {
        element: '[data-tour="settings-account"]',
        popover: {
          title: "Your Account",
          description:
            "View your email, change your password, or sign out from all devices here.",
          side: "bottom",
          align: "start"
        }
      }
    ]
  }
];

export function getTourById(tourId) {
  return TOURS.find((t) => t.id === tourId) || null;
}
