// Shared Project Data for PABIT Portfolio
const PROJECTS = [
  {
    slug: "indoor-nav",
    title: "Indoor Navigation",
    client: "SJB Institute of Technology",
    year: 2026,
    discipline: "Spatial Computing • Graph Routing",
    services: ["Spatial Systems", "A* Pathfinding", "Full-Stack Web App", "UI/UX Design"],
    results: ["PBL Excellence Award", "Production Deployment", "Zero-Beacon Wayfinding"],
    description: "An indoor navigation system engineered for college campuses and complex multi-floor facilities.",
    headline: "An indoor navigation system engineered for college campuses and complex multi-floor facilities.",
    summary: "Indoor Navigation is a full-stack spatial intelligence platform that maps complex architectural spaces floor-by-floor. Combining a canvas-based topology editor, real-time A* graph pathfinding, and frictionless QR-anchored location discovery, the system delivers turn-by-turn indoor routing directly in mobile browsers without costly beacon hardware.",
    url: "https://nav.pabit.in/",
    cover: "/assets/shots/indoor-nav/poster-indoor-navigation.png",
    sleeve: "/assets/shots/indoor-nav/poster-indoor-navigation.png",
    shots: [
      { src: "/assets/shots/indoor-nav/editor.png", width: 1920, height: 1080, alt: "Indoor Navigation Map Editor Canvas", pair: false },
      { src: "/assets/shots/indoor-nav/navigation.png", width: 1920, height: 1080, alt: "Indoor Navigation Real-time Route Visualization", pair: false },
      { src: "/assets/shots/indoor-nav/campus_map.png", width: 444, height: 1077, alt: "Indoor Navigation Campus Map", pair: true },
      { src: "/assets/shots/indoor-nav/floor_view.png", width: 449, height: 1079, alt: "Indoor Navigation Multi-Floor Architecture", pair: true },
      { src: "/assets/shots/indoor-nav/setup_route.png", width: 450, height: 1079, alt: "Indoor Navigation QR-Anchored Route Setup", pair: true },
      { src: "/assets/shots/indoor-nav/navigation_steps.png", width: 447, height: 1079, alt: "Indoor Navigation Turn-by-Turn Mobile Guidance", pair: true },
      { src: "/assets/shots/indoor-nav/events.png", width: 1920, height: 1080, alt: "Indoor Navigation Event Management & Spatial Anchoring", pair: false }
    ],
    sections: [
      {
        at: 1,
        label: "THE BRIEF",
        lead: "GPS ends at the entrance. We engineered what comes next.",
        body: [
          "LARGE MULTI-STORY CAMPUS BUILDINGS ARE CONFUSING LABYRINTHS FOR FRESHMEN, VISITORS, AND STAFF. STANDARD SATELLITE NAVIGATION SIGNALS CANNOT PENETRATE CONCRETE AND STEEL, LEAVING USERS STRANDED BETWEEN FLOORS AND CORRIDORS.",
          "THE BRIEF: ARCHITECT A FULL-STACK, ZERO-HARDWARE INDOOR POSITIONING AND NAVIGATION ENGINE ACCESSIBLE FROM ANY MOBILE DEVICE BROWSER."
        ]
      },
      {
        at: 2,
        label: "01 • TOPOLOGY",
        lead: "HTML5 Canvas floor digitization and topological graph models.",
        body: [
          "ADMINISTRATORS DIGITIZE CAMPUS FLOORS USING A HIGH-PRECISION TILE PAINTER WITH 10+ INTELLIGENT TILE TYPES INCLUDING CORRIDORS, STAIRS, RESTROOMS, AND RESTRICTED ZONES.",
          "THE ENGINE COMPILES VISUAL PATHS INTO MATHEMATICAL TOPOLOGY GRAPHS OF INTERSECTION NODES AND DIRECTIONAL EDGES, EXPORTING LIGHTWEIGHT JSON SCHEMAS WITH SUB-PIXEL PRECISION."
        ]
      },
      {
        at: 4,
        label: "02 • PATHFINDING",
        lead: "Micro-latency A* graph search and human step interpretation.",
        body: [
          "A HIGH-PERFORMANCE IN-BROWSER ROUTING ENGINE COMPUTES PROVABLY OPTIMAL PATHS ACROSS CORRIDORS AND VERTICAL STAIRWELL NODES IN UNDER 15 MILLISECONDS.",
          "VECTOR ANGLE COMPUTATION PARSES GEOMETRIC PATH SEGMENTS INTO ACTIONABLE NATURAL-LANGUAGE HUMAN DIRECTIONS: STRAIGHTAWAYS, TURNS, AND STAIRWELL FLOOR TRANSITIONS."
        ]
      },
      {
        at: 6,
        label: "03 • PHYSICAL BRIDGE",
        lead: "Zero-cost QR entrance infrastructure and live event anchoring.",
        body: [
          "EVERY REGISTERED ROOM ENTRANCE RECEIVES A DYNAMICALLY GENERATED LOCATION QR CODE. SCANNING LAUNCHES THE WEB APP WITH PRE-FILLED LOCALIZATION, ELIMINATING EXPENSIVE BLUETOOTH BEACON INSTALLATIONS.",
          "CAMPUS SEMINARS AND CLASSES ARE SPATIALLY TIED TO ROOM IDS, ALLOWING ATTENDEES TO ROUTE DIRECTLY TO VENUES WITH A SINGLE TAP."
        ]
      }
    ],
    nextSlug: "more-projects"
  },
  {
    slug: "more-projects",
    title: "More Projects Soon",
    client: "PABIT Portfolio",
    year: 2026,
    discipline: "Engineering • Spatial Computing • Web",
    services: ["Full-Stack Engineering", "Interface Design", "Systems Architecture", "Interactive WebGL"],
    results: ["Multiple Active Projects", "Archival in Progress", "Case Studies Queued"],
    description: "Additional projects and case studies are currently being curated and will be listed here soon.",
    headline: "More projects and case studies are currently being documented and will be published shortly.",
    summary: "A backlog of client work, hackathon winners, and production systems is currently being prepared for presentation. Capturing high-fidelity screenshots, system architecture diagrams, and comprehensive project metrics takes time—this placeholder marks upcoming case study releases.",
    url: "/future-page-1",
    cover: "/assets/shots/more-projects-poster.png",
    sleeve: "/assets/shots/more-projects-sleeve.png",
    shots: [
      { src: "/assets/shots/more-projects-poster.png", width: 1400, height: 1050, alt: "More Projects Coming Soon Poster", pair: false }
    ],
    sections: [
      {
        at: 1,
        label: "THE DISPATCH",
        lead: "Active builds in the pipeline. Case studies currently compiling.",
        body: [
          "CURATING DETAILED DESIGN SPECIFICATIONS, PRODUCTION METRICS, AND INTERACTIVE DEMOS REQUIRES THOROUGH DOCUMENTATION.",
          "ADDITIONAL CASE STUDIES ACROSS SPATIAL SYSTEMS, WEBAPPS, AND CREATIVE ENGINEERING ARE CURRENTLY BEING INDEXED AND WILL BE ADDED IN THE UPCOMING REEL RELEASES."
        ]
      }
    ],
    nextSlug: "indoor-nav"
  }
];

if (typeof window !== 'undefined') {
  window.PROJECTS = PROJECTS;
  window.PROJECTS_DATA = PROJECTS.reduce((acc, p) => {
    acc[p.slug] = p;
    return acc;
  }, {});
}
if (typeof module !== 'undefined' && module.exports) {
  module.exports = { PROJECTS };
}
