
const SKILL_PATTERNS = [
    {
        name: "JavaScript",
        category: "Programming Language",
        patterns: [
            /\bjavascript\b/i,
            /\bjs\b/i,
            /\becmascript\b/i
        ]
    },
    {
        name: "TypeScript",
        category: "Programming Language",
        patterns: [
            /\btypescript\b/i,
            /\bts\b/i
        ]
    },
    {
        name: "Java",
        category: "Programming Language",
        patterns: [
            /\bjava\b/i
        ]
    },
    {
        name: "Python",
        category: "Programming Language",
        patterns: [
            /\bpython\b/i
        ]
    },
    {
        name: "C++",
        category: "Programming Language",
        patterns: [
            /\bc\+\+\b/i
        ]
    },
    {
        name: "C",
        category: "Programming Language",
        patterns: [
            /\bc language\b/i,
            /\blanguage c\b/i
        ]
    },
    {
        name: "HTML",
        category: "Web Technology",
        patterns: [
            /\bhtml\b/i,
            /\bhtml5\b/i
        ]
    },
    {
        name: "CSS",
        category: "Web Technology",
        patterns: [
            /\bcss\b/i,
            /\bcascading style sheets?\b/i
        ]
    },
    {
        name: "React",
        category: "Framework",
        patterns: [
            /\breact(?:\.js)?\b/i
        ]
    },
    {
        name: "Angular",
        category: "Framework",
        patterns: [
            /\bangular\b/i
        ]
    },
    {
        name: "Vue",
        category: "Framework",
        patterns: [
            /\bvue(?:\.js)?\b/i
        ]
    },
    {
        name: "Node.js",
        category: "Runtime",
        patterns: [
            /\bnode\.?js\b/i
        ]
    },
    {
        name: "Express",
        category: "Framework",
        patterns: [
            /\bexpress(?:\.js)?\b/i
        ]
    },
    {
        name: "Tailwind CSS",
        category: "Framework",
        patterns: [
            /\btailwind(?:\s+css)?\b/i
        ]
    },
    {
        name: "Bootstrap",
        category: "Framework",
        patterns: [
            /\bbootstrap\b/i
        ]
    },
    {
        name: "Git",
        category: "Tool",
        patterns: [
            /\bgit\b/i,
            /\bgit version control\b/i
        ]
    },
    {
        name: "GitHub",
        category: "Platform",
        patterns: [
            /\bgithub\b/i
        ]
    },
    {
        name: "Docker",
        category: "Tool",
        patterns: [
            /\bdocker\b/i
        ]
    },
    {
        name: "SQL",
        category: "Database Technology",
        patterns: [
            /\bsql\b/i,
            /\bpostgres(?:ql)?\b/i,
            /\bmysql\b/i
        ]
    },
    {
        name: "Responsive Design",
        category: "Development Concept",
        patterns: [
            /\bresponsive design\b/i,
            /\bresponsive layout\b/i,
            /\bmedia queries\b/i,
            /\bsmaller screens\b/i,
            /\bsmall screens\b/i,
            /\bmobile[- ]friendly\b/i,
            /\bmobile layout\b/i
        ]
    },
    {
        name: "Frontend",
        category: "Development Area",
        patterns: [
            /\bfrontend\b/i,
            /\bfront-end\b/i,
            /\buser interface\b/i,
            /\bui development\b/i,
            /\bnavigation menu\b/i,
            /\bweb page\b/i,
            /\bbrowser interface\b/i
        ]
    },
    {
        name: "Backend",
        category: "Development Area",
        patterns: [
            /\bbackend\b/i,
            /\bback-end\b/i,
            /\bserver[- ]side\b/i,
            /\bapi development\b/i,
            /\bserver logic\b/i
        ]
    }
];

function extractIssueSkills(issue) {
    if (!issue || typeof issue !== "object") {
        throw new Error("A valid issue object is required");
    }

    const title = typeof issue.title === "string"
        ? issue.title
        : "";

    const description = typeof issue.description === "string"
        ? issue.description
        : "";

    const labels = Array.isArray(issue.labels)
        ? issue.labels.filter(label => typeof label === "string")
        : [];

    const sources = {
        title,
        description,
        labels: labels.join(" ")
    };

    const extractedSkills = [];

    for (const skill of SKILL_PATTERNS) {
        const matchedFrom = Object.entries(sources)
            .filter(([, content]) =>
                skill.patterns.some(pattern => pattern.test(content))
            )
            .map(([source]) => source);

        if (matchedFrom.length > 0) {
            extractedSkills.push({
                name: skill.name,
                category: skill.category,
                matchedFrom
            });
        }
    }

    return extractedSkills;
}

export {
    extractIssueSkills
};
