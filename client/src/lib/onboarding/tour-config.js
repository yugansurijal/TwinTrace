/**
 * Centralized tour configuration for TwinTrace's existing modules.
 * Every selector targets a stable [data-tour="..."] attribute.
 */

export const TOURS = [
  {
    id: "dashboard",
    title: "Dashboard & Workspace Tour",
    description: "Learn how to navigate TwinTrace, read experiment verdicts, and launch audits.",
    route: "/app",
    steps: [
      {
        element: '[data-tour="sidebar-nav"]',
        popover: {
          title: "Workspace Navigation",
          description:
            "Switch between your Dashboard, Projects, Authentication Lab, Experiment History, Reports, and Settings.",
          side: "right",
          align: "start"
        }
      },
      {
        element: '[data-tour="dashboard-stats"]',
        popover: {
          title: "Real Experiment Metrics",
          description:
            "These four cards summarize your projects, completed four-run experiments, and how many passed or failed.",
          side: "bottom",
          align: "start"
        }
      },
      {
        element: '[data-tour="verdict-chart"]',
        popover: {
          title: "Verdict Distribution",
          description:
            "Visualizes PASS, FAIL, and CANNOT DECIDE outcomes. TwinTrace never guesses when baseline runs disagree.",
          side: "top",
          align: "start"
        }
      },
      {
        element: '[data-tour="recent-activity"]',
        popover: {
          title: "Recent Experiment Activity",
          description:
            "Jump directly into any recent four-run audit to inspect captured browser and server requests.",
          side: "top",
          align: "start"
        }
      },
      {
        element: '[data-tour="help-launcher"]',
        popover: {
          title: "Help & Guided Tours",
          description:
            "Reopen the welcome guide or launch any module tour whenever you need a refresher.",
          side: "bottom",
          align: "end"
        }
      }
    ]
  },
  {
    id: "projects",
    title: "Project Management",
    description: "Organize controlled privacy audits into projects and start new experiments.",
    route: "/app/projects",
    steps: [
      {
        element: '[data-tour="projects-create"]',
        popover: {
          title: "Create a Project",
          description:
            "Group related four-run experiments into a project for each application or flow you want to audit.",
          side: "bottom",
          align: "start"
        }
      },
      {
        element: '[data-tour="projects-list"]',
        popover: {
          title: "Your Audit Projects",
          description:
            "Open any project to view its experiments, or launch a new differential test directly.",
          side: "top",
          align: "start"
        }
      }
    ]
  },
  {
    id: "lab",
    title: "Authentication Lab & Inspector",
    description: "Inspect Google OAuth URLs safely and explore simulated auth scenarios.",
    route: "/app/lab",
    steps: [
      {
        element: '[data-tour="permission-inspector"]',
        popover: {
          title: "Google OAuth Permission Inspector",
          description:
            "Paste any Google authorization URL to inspect its redirect address and scopes locally without opening or storing it.",
          side: "bottom",
          align: "start"
        }
      },
      {
        element: '[data-tour="lab-scenarios"]',
        popover: {
          title: "Simulated Auth Scenarios",
          description:
            "Explore how password login, OAuth, magic links, OTP codes, passkeys, and SSO behave under differential testing.",
          side: "top",
          align: "start"
        }
      }
    ]
  },
  {
    id: "history",
    title: "Experiment History",
    description: "Filter past runs by scenario or verdict and inspect request timelines.",
    route: "/app/experiments",
    steps: [
      {
        element: '[data-tour="history-list"]',
        popover: {
          title: "Captured Experiment History",
          description:
            "Review every completed or running four-run experiment and open detailed evidence reports.",
          side: "top",
          align: "start"
        }
      }
    ]
  },
  {
    id: "reports",
    title: "Audit Reports",
    description: "Export structured JSON evidence or branded PDF audit reports.",
    route: "/app/reports",
    steps: [
      {
        element: '[data-tour="reports-list"]',
        popover: {
          title: "Downloadable Audit Reports",
          description:
            "Export machine-readable JSON or formatted PDF reports for any completed experiment.",
          side: "top",
          align: "start"
        }
      }
    ]
  },
  {
    id: "settings",
    title: "Account Settings",
    description: "Manage your profile, password, and active sessions.",
    route: "/app/settings",
    steps: [
      {
        element: '[data-tour="settings-account"]',
        popover: {
          title: "Account & Session Controls",
          description:
            "Verify your signed-in account details, update your password, or sign out all active sessions.",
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
