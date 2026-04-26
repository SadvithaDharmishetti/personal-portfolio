const modal = document.getElementById("authModal");
const signupButtons = [
    document.getElementById("signInBtn"),
    document.getElementById("heroSignInBtn")
].filter(Boolean);
const loginButtons = [
    document.getElementById("loginAccessBtn"),
    document.getElementById("heroLoginBtn")
].filter(Boolean);
const closeModalBtn = document.getElementById("closeModalBtn");
const logoutBtn = document.getElementById("logoutBtn");
const profileAccessBtn = document.getElementById("profileAccessBtn");
const signupIntro = document.getElementById("signupIntro");
const registrationForm = document.getElementById("registrationForm");
const loginForm = document.getElementById("loginForm");
const profileDetailsForm = document.getElementById("profileDetailsForm");
const brandButton = document.getElementById("brandButton");
const brandText = document.getElementById("brandText");
const captchaText = document.getElementById("captchaText");
const captchaInput = document.getElementById("captchaInput");
const refreshCaptchaBtn = document.getElementById("refreshCaptchaBtn");
const formMessage = document.getElementById("formMessage");
const loginMessage = document.getElementById("loginMessage");
const profileMessage = document.getElementById("profileMessage");
const fullNameInput = document.getElementById("fullName");
const usernameInput = document.getElementById("username");
const loginBtn = document.getElementById("loginBtn");
const backToSignupBtn = document.getElementById("backToSignupBtn");
const loginUsernameInput = document.getElementById("loginUsername");
const loginPasswordInput = document.getElementById("loginPassword");
const profileIntro = document.querySelector(".profile-intro");
const profileExperience = document.getElementById("profile-experience");
const profileResponses = document.getElementById("profileResponses");
const responseGrid = document.getElementById("responseGrid");
const themeToggle = document.getElementById("themeToggle");
const navToggle = document.getElementById("navToggle");
const siteNav = document.getElementById("siteNav");
const contactForm = document.getElementById("contactForm");
const contactFormMessage = document.getElementById("contactFormMessage");
const accountStatusTitle = document.getElementById("accountStatusTitle");
const accountStatusText = document.getElementById("accountStatusText");

const SESSION_KEY = "portfolioActiveUser";
const THEME_KEY = "portfolioTheme";

const profileFields = [
    { id: "birthday", label: "Birthday" },
    { id: "age", label: "Age" },
    { id: "interests", label: "Interests" },
    { id: "hobbies", label: "Hobbies" },
    { id: "strengths", label: "Strengths" },
    { id: "weaknesses", label: "Weaknesses" },
    { id: "currentWork", label: "What You Are Doing" },
    { id: "futureGoal", label: "What You Want To Become" }
];

let generatedCaptcha = "";
let revealObserver;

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

function openModal(mode = "signup") {
    modal.classList.add("show");
    modal.setAttribute("aria-hidden", "false");
    if (mode === "login") {
        showLoginForm();
        return;
    }

    showSignupForm();
}

function closeModal() {
    modal.classList.remove("show");
    modal.setAttribute("aria-hidden", "true");
    formMessage.textContent = "";
    loginMessage.textContent = "";
    formMessage.classList.remove("is-success");
    loginMessage.classList.remove("is-success");
}

function showSignupForm() {
    signupIntro.classList.remove("hidden");
    registrationForm.style.display = "block";
    loginForm.classList.remove("show");
    formMessage.textContent = "";
    loginMessage.textContent = "";
    formMessage.classList.remove("is-success");
    loginMessage.classList.remove("is-success");
}

function showLoginForm() {
    signupIntro.classList.add("hidden");
    registrationForm.style.display = "none";
    loginForm.classList.add("show");
    formMessage.textContent = "";
    loginMessage.textContent = "";
    formMessage.classList.remove("is-success");
    loginMessage.classList.remove("is-success");
}

function setTheme(theme) {
    document.body.dataset.theme = theme;
    localStorage.setItem(THEME_KEY, theme);
}

function initializeTheme() {
    const savedTheme = localStorage.getItem(THEME_KEY);
    const systemPrefersDark = window.matchMedia("(prefers-color-scheme: dark)").matches;
    setTheme(savedTheme || (systemPrefersDark ? "dark" : "light"));
}

function toggleTheme() {
    const nextTheme = document.body.dataset.theme === "dark" ? "light" : "dark";
    setTheme(nextTheme);
}

function generateCaptcha() {
    const chars = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
    generatedCaptcha = "";

    for (let index = 0; index < 6; index += 1) {
        const randomIndex = Math.floor(Math.random() * chars.length);
        generatedCaptcha += chars[randomIndex];
    }

    captchaText.textContent = generatedCaptcha;
}

function setActiveSession(account) {
    localStorage.setItem(SESSION_KEY, JSON.stringify({
        username: account.username,
        brandName: account.brandName,
        fullName: account.fullName
    }));
}

function getActiveSession() {
    const rawSession = localStorage.getItem(SESSION_KEY);
    return rawSession ? JSON.parse(rawSession) : null;
}

function clearActiveSession() {
    localStorage.removeItem(SESSION_KEY);
}

function updateBrandName(brandName = "YourName") {
    brandText.textContent = `CraftedBy${brandName}`;
    document.title = `CraftedBy${brandName}`;
}

function updateAuthButtons(isLoggedIn) {
    signupButtons.forEach((button) => {
        button.classList.toggle("hidden", isLoggedIn);
    });
    loginButtons.forEach((button) => {
        button.classList.toggle("hidden", isLoggedIn);
    });
    logoutBtn.classList.toggle("hidden", !isLoggedIn);
    profileAccessBtn.classList.toggle("hidden", !isLoggedIn);
}

function updateAccountStatus(account = null) {
    if (!account) {
        accountStatusTitle.textContent = "Create an account or log back in.";
        accountStatusText.textContent = "Your saved profile and resume tools stay available whenever you sign in again.";
        return;
    }

    accountStatusTitle.textContent = `Welcome, ${account.fullName}.`;
    accountStatusText.textContent = account.profile
        ? "Your saved account is active. You can revisit your profile, resume, and every section of the website right away."
        : "Your account is active. Finish your profile to unlock your saved story and keep everything ready for your next visit.";
}

function observeRevealElement(element) {
    if (element && revealObserver) {
        revealObserver.observe(element);
    }
}

function setupRevealAnimations() {
    revealObserver = new IntersectionObserver((entries) => {
        entries.forEach((entry) => {
            if (entry.isIntersecting) {
                entry.target.classList.add("is-visible");
                revealObserver.unobserve(entry.target);
            }
        });
    }, { threshold: 0.14 });

    document.querySelectorAll(".reveal-on-scroll").forEach((element) => {
        observeRevealElement(element);
    });
}

function resetProfileForm() {
    if (profileDetailsForm) {
        profileDetailsForm.reset();
    }

    if (profileMessage) {
        profileMessage.textContent = "";
        profileMessage.classList.remove("is-success");
    }
}

function fillProfileForm(profile = {}) {
    profileFields.forEach(({ id }) => {
        const field = document.getElementById(id);

        if (field) {
            field.value = profile[id] || "";
        }
    });
}

function renderProfileResponses(profile) {
    responseGrid.innerHTML = "";

    if (!profile) {
        profileResponses.classList.add("hidden");
        return;
    }

    profileFields.forEach(({ id, label }, index) => {
        const card = document.createElement("article");
        card.className = "response-card";
        card.style.transitionDelay = `${index * 0.06}s`;

        const title = document.createElement("h3");
        title.textContent = label;

        const body = document.createElement("p");
        body.textContent = profile[id] || "Not added yet.";

        card.append(title, body);
        responseGrid.appendChild(card);

        requestAnimationFrame(() => {
            card.classList.add("is-visible");
        });
    });

    profileResponses.classList.remove("hidden");
}

function showProfileExperience(account, shouldScroll = false) {
    if (!profileExperience || !profileIntro || !profileDetailsForm || !profileResponses || !responseGrid) {
        return;
    }

    profileExperience.classList.remove("hidden");

    if (account.profile) {
        profileIntro.classList.add("hidden");
        profileDetailsForm.classList.add("hidden");
        renderProfileResponses(account.profile);
    } else {
        profileIntro.classList.remove("hidden");
        profileDetailsForm.classList.remove("hidden");
        fillProfileForm(account.profile);
        renderProfileResponses(account.profile);
    }

    observeRevealElement(profileIntro);
    observeRevealElement(profileResponses);
    document.querySelectorAll(".profile-form .reveal-on-scroll").forEach(observeRevealElement);

    if (shouldScroll) {
        profileExperience.scrollIntoView({ behavior: "smooth", block: "start" });
    }
}

function hideProfileExperience() {
    if (!profileExperience || !profileIntro || !profileDetailsForm || !profileResponses || !responseGrid) {
        return;
    }

    profileExperience.classList.add("hidden");
    profileIntro.classList.remove("hidden");
    profileDetailsForm.classList.remove("hidden");
    profileResponses.classList.add("hidden");
    responseGrid.innerHTML = "";
    resetProfileForm();
}

function applyLoggedOutState() {
    updateBrandName("YourName");
    updateAuthButtons(false);
    updateAccountStatus();
    hideProfileExperience();
}

function applyLoggedInState(account, shouldScroll = false) {
    updateBrandName(account.brandName);
    updateAuthButtons(true);
    updateAccountStatus(account);
    showProfileExperience(account, shouldScroll);
}

function validateContactForm(name, email, message) {
    if (!name || !email || !message) {
        return "Please complete all contact fields.";
    }

    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
        return "Please enter a valid email address.";
    }

    if (message.trim().length < 20) {
        return "Please enter a message with at least 20 characters.";
    }

    return "";
}

function closeNavigationMenu() {
    if (!siteNav || !navToggle) {
        return;
    }

    siteNav.classList.remove("open");
    navToggle.setAttribute("aria-expanded", "false");
}

async function getAccountByUsername(username) {
    const data = await requestJson(`/api/user?username=${encodeURIComponent(username)}`);
    return data.user;
}

async function createAccount(account) {
    const data = await requestJson("/api/signup", {
        method: "POST",
        body: JSON.stringify(account)
    });
    return data.user;
}

async function loginAccount(credentials) {
    const data = await requestJson("/api/login", {
        method: "POST",
        body: JSON.stringify(credentials)
    });
    return data.user;
}

async function saveProfile(username, profile) {
    const data = await requestJson("/api/profile", {
        method: "PUT",
        body: JSON.stringify({ username, profile })
    });
    return data.user;
}

signupButtons.forEach((button) => {
    button.addEventListener("click", () => openModal("signup"));
});

loginButtons.forEach((button) => {
    button.addEventListener("click", () => openModal("login"));
});

closeModalBtn.addEventListener("click", closeModal);

window.addEventListener("click", (event) => {
    if (event.target === modal) {
        closeModal();
    }
});

brandButton.addEventListener("click", () => {
    closeNavigationMenu();
    window.scrollTo({ top: 0, behavior: "smooth" });
});

themeToggle.addEventListener("click", toggleTheme);
refreshCaptchaBtn.addEventListener("click", generateCaptcha);
loginBtn.addEventListener("click", showLoginForm);
backToSignupBtn.addEventListener("click", showSignupForm);

if (navToggle && siteNav) {
    navToggle.addEventListener("click", () => {
        const isOpen = siteNav.classList.toggle("open");
        navToggle.setAttribute("aria-expanded", String(isOpen));
    });

    siteNav.querySelectorAll("a").forEach((link) => {
        link.addEventListener("click", closeNavigationMenu);
    });
}

logoutBtn.addEventListener("click", () => {
    clearActiveSession();
    applyLoggedOutState();
    window.scrollTo({ top: 0, behavior: "smooth" });
});

profileAccessBtn.addEventListener("click", () => {
    profileExperience.scrollIntoView({ behavior: "smooth", block: "start" });
});

registrationForm.addEventListener("submit", async (event) => {
    event.preventDefault();

    const fullName = fullNameInput.value.trim();
    const username = usernameInput.value.trim();
    const email = document.getElementById("email").value.trim();
    const phone = document.getElementById("phone").value.trim();
    const password = document.getElementById("password").value;
    const confirmPassword = document.getElementById("confirmPassword").value;
    const enteredCaptcha = captchaInput.value.trim().toUpperCase();

    if (!fullName || !username || !email || !phone || !password || !confirmPassword || !enteredCaptcha) {
        formMessage.textContent = "Please fill in all the details in the sign in form.";
        return;
    }

    if (password !== confirmPassword) {
        formMessage.textContent = "Create Password and Confirm Password must match.";
        return;
    }

    if (enteredCaptcha !== generatedCaptcha) {
        formMessage.textContent = "Captcha is incorrect. Please try again.";
        captchaInput.value = "";
        generateCaptcha();
        return;
    }

    try {
        const account = await createAccount({
            fullName,
            username,
            email,
            phone,
            password
        });

        setActiveSession(account);
        applyLoggedInState(account, true);
        formMessage.textContent = `Welcome ${account.fullName}! Your website name is now CraftedBy${account.brandName}.`;
        formMessage.classList.add("is-success");
        registrationForm.reset();
        generateCaptcha();

        setTimeout(() => {
            formMessage.classList.remove("is-success");
            closeModal();
        }, 900);
    } catch (error) {
        formMessage.classList.remove("is-success");
        formMessage.textContent = error.message || "We could not save your account right now. Please try again.";
    }
});

loginForm.addEventListener("submit", async (event) => {
    event.preventDefault();

    const loginUsername = loginUsernameInput.value.trim();
    const loginPassword = loginPasswordInput.value;

    if (!loginUsername || !loginPassword) {
        loginMessage.textContent = "Please enter your username and password.";
        return;
    }

    try {
        const account = await loginAccount({
            username: loginUsername,
            password: loginPassword
        });

        setActiveSession(account);
        applyLoggedInState(account, true);
        loginMessage.textContent = `Welcome back ${account.fullName}! Your profile page is ready.`;
        loginMessage.classList.add("is-success");
        loginForm.reset();

        setTimeout(() => {
            loginMessage.classList.remove("is-success");
            closeModal();
        }, 900);
    } catch (error) {
        loginMessage.classList.remove("is-success");
        loginMessage.textContent = error.message || "We could not log you in right now. Please try again.";
    }
});

if (profileDetailsForm) {
    profileDetailsForm.addEventListener("submit", async (event) => {
        event.preventDefault();

        const session = getActiveSession();

        if (!session) {
            profileMessage.textContent = "Please log in first to save your story.";
            return;
        }

        const profile = {};

        for (const { id } of profileFields) {
            const field = document.getElementById(id);
            const value = field ? field.value.trim() : "";

            if (!value) {
                profileMessage.textContent = "Please complete every profile question before saving.";
                return;
            }

            profile[id] = value;
        }

        try {
            const updatedAccount = await saveProfile(session.username, profile);
            setActiveSession(updatedAccount);
            profileIntro.classList.add("hidden");
            profileDetailsForm.classList.add("hidden");
            renderProfileResponses(profile);
            profileMessage.textContent = "Your profile story is saved and shown below.";
            profileMessage.classList.add("is-success");
            profileResponses.scrollIntoView({ behavior: "smooth", block: "start" });
        } catch (error) {
            profileMessage.classList.remove("is-success");
            profileMessage.textContent = error.message || "We could not save your profile right now. Please try again.";
        }
    });
}

contactForm.addEventListener("submit", (event) => {
    event.preventDefault();

    const name = document.getElementById("contactName").value.trim();
    const email = document.getElementById("contactEmail").value.trim();
    const message = document.getElementById("contactMessage").value.trim();
    const errorMessage = validateContactForm(name, email, message);

    if (errorMessage) {
        contactFormMessage.classList.remove("is-success");
        contactFormMessage.textContent = errorMessage;
        return;
    }

    contactFormMessage.classList.add("is-success");
    contactFormMessage.textContent = "Thanks, your message is ready to send. I will get back to you soon.";
    contactForm.reset();
});

window.addEventListener("DOMContentLoaded", async () => {
    initializeTheme();
    generateCaptcha();
    showSignupForm();
    setupRevealAnimations();

    try {
        const session = getActiveSession();

        if (session?.username) {
            const account = await getAccountByUsername(session.username);

            if (account) {
                applyLoggedInState(account);
                return;
            }
        }

        applyLoggedOutState();
    } catch (error) {
        applyLoggedOutState();
        formMessage.textContent = "Database connection is unavailable right now. Start the local server and check the PostgreSQL password in .env.";
    }
});
