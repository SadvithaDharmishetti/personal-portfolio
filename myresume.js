const SESSION_KEY = "portfolioActiveUser";
const DRAFT_KEY = "portfolioResumeBuilderDraft";

const resumeForm = document.getElementById("resumeForm");
const educationContainer = document.getElementById("educationContainer");
const projectsContainer = document.getElementById("projectsContainer");
const experienceContainer = document.getElementById("experienceContainer");
const templateInputs = document.querySelectorAll('input[name="template"]');
const progressBar = document.getElementById("progressBar");
const progressText = document.getElementById("progressText");
const resumePreview = document.getElementById("resumePreview");

const previewFullName = document.getElementById("previewFullName");
const previewHeadline = document.getElementById("previewHeadline");
const previewContact = document.getElementById("previewContact");
const previewSummary = document.getElementById("previewSummary");
const previewEducation = document.getElementById("previewEducation");
const previewTechnicalSkills = document.getElementById("previewTechnicalSkills");
const previewSoftSkills = document.getElementById("previewSoftSkills");
const previewProjects = document.getElementById("previewProjects");
const previewExperience = document.getElementById("previewExperience");
const previewCertifications = document.getElementById("previewCertifications");
const previewAchievements = document.getElementById("previewAchievements");
const previewHobbies = document.getElementById("previewHobbies");

const addButtons = document.querySelectorAll("[data-add-section]");
const downloadButtons = [
    document.getElementById("downloadResumeTop"),
    document.getElementById("downloadResumeHero"),
    document.getElementById("downloadResumePreview")
];

let saveTimer;
let activeSession = null;
let resumeState = {
    template: "professional",
    fullName: "",
    email: "",
    phone: "",
    address: "",
    linkedin: "",
    github: "",
    portfolio: "",
    summary: "",
    technicalSkills: "",
    softSkills: "",
    certifications: "",
    achievements: "",
    hobbies: "",
    education: [],
    projects: [],
    experience: []
};

function createUid(prefix) {
    return `${prefix}-${Date.now()}-${Math.random().toString(16).slice(2, 8)}`;
}

function defaultEducation() {
    return {
        id: createUid("education"),
        degree: "",
        institution: "",
        location: "",
        startYear: "",
        endYear: "",
        score: ""
    };
}

function defaultProject() {
    return {
        id: createUid("project"),
        title: "",
        technologies: "",
        description: ""
    };
}

function defaultExperience() {
    return {
        id: createUid("experience"),
        role: "",
        company: "",
        duration: "",
        description: ""
    };
}

async function requestJson(url, options = {}) {
    const response = await fetch(url, {
        headers: {
            "Content-Type": "application/json",
            ...(options.headers || {})
        },
        ...options
    });

    const data = await response.json().catch(() => ({}));

    if (!response.ok) {
        throw new Error(data.error || "Request failed.");
    }

    return data;
}

function getActiveSession() {
    const rawSession = sessionStorage.getItem(SESSION_KEY);
    return rawSession ? JSON.parse(rawSession) : null;
}

function normaliseState(rawState = {}) {
    return {
        ...resumeState,
        ...rawState,
        education: rawState.education?.length ? rawState.education : [defaultEducation()],
        projects: rawState.projects?.length ? rawState.projects : [defaultProject()],
        experience: rawState.experience?.length ? rawState.experience : [defaultExperience()]
    };
}

async function loadSavedState() {
    activeSession = getActiveSession();

    if (activeSession?.username) {
        try {
            const data = await requestJson(`/api/resume?username=${encodeURIComponent(activeSession.username)}`);
            const remoteState = data.resume || {};
            resumeState = normaliseState({
                ...remoteState,
                fullName: remoteState.fullName || activeSession.fullName || ""
            });
            return;
        } catch (error) {
            console.error(error.message);
        }
    }

    const rawDraft = localStorage.getItem(DRAFT_KEY);

    if (rawDraft) {
        try {
            resumeState = normaliseState(JSON.parse(rawDraft));
            return;
        } catch (error) {
            console.error(error.message);
        }
    }

    resumeState = normaliseState({
        fullName: activeSession?.fullName || ""
    });
}

async function saveState() {
    localStorage.setItem(DRAFT_KEY, JSON.stringify(resumeState));

    if (!activeSession?.username) {
        return;
    }

    await requestJson("/api/resume", {
        method: "PUT",
        body: JSON.stringify({
            username: activeSession.username,
            resume: resumeState
        })
    });
}

function queueSave() {
    clearTimeout(saveTimer);
    saveTimer = setTimeout(async () => {
        try {
            await saveState();
        } catch (error) {
            console.error(error.message);
        }
    }, 450);
}

function syncSimpleFieldsFromForm() {
    const formData = new FormData(resumeForm);

    [
        "fullName",
        "email",
        "phone",
        "address",
        "linkedin",
        "github",
        "portfolio",
        "summary",
        "technicalSkills",
        "softSkills",
        "certifications",
        "achievements",
        "hobbies"
    ].forEach((key) => {
        resumeState[key] = (formData.get(key) || "").toString();
    });
}

function renderEducationFields() {
    educationContainer.innerHTML = "";

    resumeState.education.forEach((entry, index) => {
        const card = document.createElement("div");
        card.className = "dynamic-card";
        card.innerHTML = `
            <div class="dynamic-card-header">
                <strong>Education ${index + 1}</strong>
                <button type="button" class="remove-button" data-remove-section="education" data-id="${entry.id}">Remove</button>
            </div>
            <div class="form-grid">
                <label class="input-group">
                    <span>Degree / Course</span>
                    <input type="text" data-collection="education" data-id="${entry.id}" data-field="degree" value="${entry.degree}">
                </label>
                <label class="input-group">
                    <span>Institution</span>
                    <input type="text" data-collection="education" data-id="${entry.id}" data-field="institution" value="${entry.institution}">
                </label>
                <label class="input-group">
                    <span>Location</span>
                    <input type="text" data-collection="education" data-id="${entry.id}" data-field="location" value="${entry.location}">
                </label>
                <label class="input-group">
                    <span>Start Year</span>
                    <input type="text" data-collection="education" data-id="${entry.id}" data-field="startYear" value="${entry.startYear}">
                </label>
                <label class="input-group">
                    <span>End Year</span>
                    <input type="text" data-collection="education" data-id="${entry.id}" data-field="endYear" value="${entry.endYear}">
                </label>
                <label class="input-group">
                    <span>Score / CGPA</span>
                    <input type="text" data-collection="education" data-id="${entry.id}" data-field="score" value="${entry.score}">
                </label>
            </div>
        `;
        educationContainer.appendChild(card);
    });
}

function renderProjectFields() {
    projectsContainer.innerHTML = "";

    resumeState.projects.forEach((entry, index) => {
        const card = document.createElement("div");
        card.className = "dynamic-card";
        card.innerHTML = `
            <div class="dynamic-card-header">
                <strong>Project ${index + 1}</strong>
                <button type="button" class="remove-button" data-remove-section="projects" data-id="${entry.id}">Remove</button>
            </div>
            <div class="form-grid">
                <label class="input-group">
                    <span>Project Title</span>
                    <input type="text" data-collection="projects" data-id="${entry.id}" data-field="title" value="${entry.title}">
                </label>
                <label class="input-group">
                    <span>Technologies Used</span>
                    <input type="text" data-collection="projects" data-id="${entry.id}" data-field="technologies" value="${entry.technologies}">
                </label>
                <label class="input-group full-span">
                    <span>Description</span>
                    <textarea rows="4" data-collection="projects" data-id="${entry.id}" data-field="description">${entry.description}</textarea>
                </label>
            </div>
        `;
        projectsContainer.appendChild(card);
    });
}

function renderExperienceFields() {
    experienceContainer.innerHTML = "";

    resumeState.experience.forEach((entry, index) => {
        const card = document.createElement("div");
        card.className = "dynamic-card";
        card.innerHTML = `
            <div class="dynamic-card-header">
                <strong>Experience ${index + 1}</strong>
                <button type="button" class="remove-button" data-remove-section="experience" data-id="${entry.id}">Remove</button>
            </div>
            <div class="form-grid">
                <label class="input-group">
                    <span>Role / Position</span>
                    <input type="text" data-collection="experience" data-id="${entry.id}" data-field="role" value="${entry.role}">
                </label>
                <label class="input-group">
                    <span>Company / Organization</span>
                    <input type="text" data-collection="experience" data-id="${entry.id}" data-field="company" value="${entry.company}">
                </label>
                <label class="input-group full-span">
                    <span>Duration</span>
                    <input type="text" data-collection="experience" data-id="${entry.id}" data-field="duration" value="${entry.duration}">
                </label>
                <label class="input-group full-span">
                    <span>Description</span>
                    <textarea rows="4" data-collection="experience" data-id="${entry.id}" data-field="description">${entry.description}</textarea>
                </label>
            </div>
        `;
        experienceContainer.appendChild(card);
    });
}

function renderDynamicSections() {
    renderEducationFields();
    renderProjectFields();
    renderExperienceFields();
}

function hydrateSimpleFields() {
    Object.entries(resumeState).forEach(([key, value]) => {
        const field = resumeForm.elements.namedItem(key);
        if (field && typeof value === "string") {
            field.value = value;
        }
    });
}

function updateTemplateSelection() {
    templateInputs.forEach((input) => {
        input.checked = input.value === resumeState.template;
    });

    resumePreview.className = `resume-preview template-${resumeState.template}`;
}

function renderPreviewList(container, items, formatter) {
    container.innerHTML = "";

    if (!items.length) {
        const placeholder = document.createElement("p");
        placeholder.textContent = "Add details in the form to preview them here.";
        container.appendChild(placeholder);
        return;
    }

    items.forEach((item) => {
        const card = document.createElement("div");
        card.className = "preview-item";
        card.innerHTML = formatter(item);
        container.appendChild(card);
    });
}

function updatePreview() {
    previewFullName.textContent = resumeState.fullName || "Your Name";
    previewHeadline.textContent = resumeState.summary || "Career objective will appear here.";
    previewSummary.textContent = resumeState.summary || "Fill in the form to see your summary here.";
    previewTechnicalSkills.textContent = resumeState.technicalSkills || "Add your technical skills.";
    previewSoftSkills.textContent = resumeState.softSkills || "Add your soft skills.";
    previewCertifications.textContent = resumeState.certifications || "Add certifications.";
    previewAchievements.textContent = resumeState.achievements || "Add achievements.";
    previewHobbies.textContent = resumeState.hobbies || "Add hobbies and interests.";

    previewContact.innerHTML = "";
    [
        resumeState.email,
        resumeState.phone,
        resumeState.address,
        resumeState.linkedin,
        resumeState.github,
        resumeState.portfolio
    ].filter(Boolean).forEach((item) => {
        const chip = document.createElement("span");
        chip.className = "preview-chip";
        chip.textContent = item;
        previewContact.appendChild(chip);
    });

    renderPreviewList(previewEducation, resumeState.education.filter((item) => item.degree || item.institution), (item) => `
        <strong>${item.degree || "Degree"}</strong>
        <span>${item.institution || "Institution"}${item.location ? `, ${item.location}` : ""}</span>
        <span>${item.startYear || ""}${item.startYear && item.endYear ? " - " : ""}${item.endYear || ""}${item.score ? ` | ${item.score}` : ""}</span>
    `);

    renderPreviewList(previewProjects, resumeState.projects.filter((item) => item.title || item.description), (item) => `
        <strong>${item.title || "Project Title"}</strong>
        <span>${item.technologies || "Technologies used"}</span>
        <p>${item.description || "Project description."}</p>
    `);

    renderPreviewList(previewExperience, resumeState.experience.filter((item) => item.role || item.company || item.description), (item) => `
        <strong>${item.role || "Role"}${item.company ? ` - ${item.company}` : ""}</strong>
        <span>${item.duration || "Duration"}</span>
        <p>${item.description || "Experience details."}</p>
    `);
}

function updateProgress() {
    const simpleFields = [
        "fullName",
        "email",
        "phone",
        "address",
        "linkedin",
        "github",
        "portfolio",
        "summary",
        "technicalSkills",
        "softSkills",
        "certifications",
        "achievements",
        "hobbies"
    ];

    let completed = simpleFields.filter((field) => resumeState[field].trim()).length;
    const total = simpleFields.length + 3;

    if (resumeState.education.some((item) => item.degree || item.institution)) completed += 1;
    if (resumeState.projects.some((item) => item.title || item.description)) completed += 1;
    if (resumeState.experience.some((item) => item.role || item.company || item.description)) completed += 1;

    const percent = Math.round((completed / total) * 100);
    progressBar.style.width = `${percent}%`;
    progressText.textContent = `${percent}% completed`;
}

function syncAndRender() {
    updateTemplateSelection();
    updatePreview();
    updateProgress();
    queueSave();
}

function addSection(type) {
    if (type === "education") resumeState.education.push(defaultEducation());
    if (type === "projects") resumeState.projects.push(defaultProject());
    if (type === "experience") resumeState.experience.push(defaultExperience());

    renderDynamicSections();
    syncAndRender();
}

function removeSection(type, id) {
    if (type === "education" && resumeState.education.length > 1) {
        resumeState.education = resumeState.education.filter((item) => item.id !== id);
    }
    if (type === "projects" && resumeState.projects.length > 1) {
        resumeState.projects = resumeState.projects.filter((item) => item.id !== id);
    }
    if (type === "experience" && resumeState.experience.length > 1) {
        resumeState.experience = resumeState.experience.filter((item) => item.id !== id);
    }

    renderDynamicSections();
    syncAndRender();
}

function handleCollectionFieldUpdate(target) {
    const collection = target.dataset.collection;
    if (!collection) return;

    const item = resumeState[collection].find((entry) => entry.id === target.dataset.id);
    if (!item) return;

    item[target.dataset.field] = target.value;
    syncAndRender();
}

function downloadResumePdf() {
    const fullName = resumeState.fullName.trim() || "my-resume";
    const options = {
        margin: 0.35,
        filename: `${fullName.replace(/\s+/g, "-").toLowerCase()}-resume.pdf`,
        image: { type: "jpeg", quality: 0.98 },
        html2canvas: { scale: 2, useCORS: true },
        jsPDF: { unit: "in", format: "a4", orientation: "portrait" }
    };

    html2pdf().set(options).from(resumePreview).save();
}

addButtons.forEach((button) => {
    button.addEventListener("click", () => addSection(button.dataset.addSection));
});

templateInputs.forEach((input) => {
    input.addEventListener("change", () => {
        resumeState.template = input.value;
        syncAndRender();
    });
});

resumeForm.addEventListener("input", (event) => {
    if (event.target.dataset.collection) {
        handleCollectionFieldUpdate(event.target);
        return;
    }

    syncSimpleFieldsFromForm();
    syncAndRender();
});

resumeForm.addEventListener("click", (event) => {
    const button = event.target.closest("[data-remove-section]");
    if (!button) return;
    removeSection(button.dataset.removeSection, button.dataset.id);
});

downloadButtons.forEach((button) => {
    button.addEventListener("click", downloadResumePdf);
});

window.addEventListener("beforeunload", () => {
    localStorage.setItem(DRAFT_KEY, JSON.stringify(resumeState));
});

window.addEventListener("DOMContentLoaded", async () => {
    await loadSavedState();
    hydrateSimpleFields();
    renderDynamicSections();
    updateTemplateSelection();
    updatePreview();
    updateProgress();
});
