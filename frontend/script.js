const API = "https://eventorbit-backend-wdfp.onrender.com";

let events = [];
let currentStep = 1;
let editingEventId = null;
const defaultWizardSubmitHTML = document.getElementById("wizard-submit")?.innerHTML || "Create Event";


// Show notifications
function showToast(message, type = "info") {
    let container = document.querySelector(".toast-container");

    if (!container) {
        container = document.createElement("div");
        container.className = "toast-container";
        document.body.appendChild(container);
    }

    const toast = document.createElement("div");
    toast.className = `toast ${type}`;
    toast.textContent = message;

    container.appendChild(toast);
    setTimeout(() => toast.remove(), 3500);
}


// Send requests to backend
async function apiRequest(url, options = {}) {
    const response = await fetch(API + url, {
        ...options,
        headers: {
            "Content-Type": "application/json",
            ...options.headers
        }
    });

    if (!response.ok) {
        const error = await response.json();
        throw new Error(error.detail || "Request failed");
    }

    return response.json();
}


// Get today's date
function todayDate() {
    const date = new Date();

    return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(date.getDate()).padStart(2, "0")}`;
}


// Format budget
function formatBudget(amount) {
    return "₹" + Number(amount).toLocaleString("en-IN");
}


// Format AI-generated Markdown
function formatAIText(text) {
    const escapeHTML = value => value
        .replace(/&/g, "&amp;")
        .replace(/</g, "&lt;")
        .replace(/>/g, "&gt;")
        .replace(/"/g, "&quot;")
        .replace(/'/g, "&#039;");

    const lines = escapeHTML(String(text || ""))
        .replace(/\r/g, "")
        .split("\n");

    let html = "";
    let inList = false;
    let inTable = false;

    function closeList() {
        if (inList) {
            html += "</ul>";
            inList = false;
        }
    }

    function inlineFormat(value) {
        return value
            // Convert escaped HTML break tags into real line breaks
            .replace(/&lt;br\s*\/?&gt;/gi, "<br>")
            .replace(/\*\*(.*?)\*\*/g, "<strong>$1</strong>")
            .replace(/\*(.*?)\*/g, "<em>$1</em>")
            .replace(/`(.*?)`/g, "<code>$1</code>");
    }

    function getCells(line) {
        return line.trim()
            .replace(/^\||\|$/g, "")
            .split("|")
            .map(cell => cell.trim());
    }

    for (let i = 0; i < lines.length; i++) {
        const line = lines[i].trim();

        if (!line) {
            closeList();
            continue;
        }

        // Markdown table
        if (
            line.includes("|") &&
            lines[i + 1] &&
            /^\s*\|?\s*:?-{3,}/.test(lines[i + 1])
        ) {
            closeList();

            const headers = getCells(line);

            html += "<div class='ai-table-wrap'>";
            html += "<table class='ai-readable-table'><thead><tr>";

            headers.forEach(cell => {
                html += `<th>${inlineFormat(cell)}</th>`;
            });

            html += "</tr></thead><tbody>";

            inTable = true;
            i++;
            continue;
        }

        // Table rows
        if (inTable) {
            if (line.includes("|")) {
                html += "<tr>";

                getCells(line).forEach(cell => {
                    html += `<td>${inlineFormat(cell)}</td>`;
                });

                html += "</tr>";
                continue;
            }

            html += "</tbody></table></div>";
            inTable = false;
        }

        // Headings
        const heading = line.match(/^#{1,4}\s+(.*)/);

        if (heading) {
            closeList();
            html += `<h4>${inlineFormat(heading[1])}</h4>`;
            continue;
        }

        // Bullet points
        if (/^[-*]\s+/.test(line)) {
            if (!inList) {
                html += "<ul>";
                inList = true;
            }

            html += `<li>${inlineFormat(line.replace(/^[-*]\s+/, ""))}</li>`;
            continue;
        }

        closeList();

        // Numbered points
        if (/^\d+[.)]\s+/.test(line)) {
            html += `<p>${inlineFormat(line)}</p>`;
            continue;
        }

        // Horizontal separator
        if (/^[-_]{3,}$/.test(line)) {
            html += "<hr>";
            continue;
        }

        // Normal paragraph
        html += `<p>${inlineFormat(line)}</p>`;
    }

    closeList();

    if (inTable) {
        html += "</tbody></table></div>";
    }

    return html;
}


// Add readable AI styles
function addAIStyles() {
    if (document.getElementById("ai-readable-styles")) return;

    const style = document.createElement("style");
    style.id = "ai-readable-styles";

    style.textContent = `
        #console-body {
            color: #f5f3ed !important;
            line-height: 1.7;
            font-size: 14px;
        }

        #console-body h4 {
            color: #e5c45c !important;
            margin: 18px 0 8px;
            font-size: 16px;
        }

        #console-body p,
        #console-body li {
            color: #f5f3ed !important;
            line-height: 1.7;
        }

        .ai-agent-output {
            margin: 14px 0 22px;
            padding: 12px;
            background: rgba(255,255,255,0.05);
            border-radius: 8px;
        }

        .ai-readable-table {
            width: 100%;
            border-collapse: collapse;
            margin: 12px 0;
            min-width: 500px;
        }

        .ai-table-wrap {
            overflow-x: auto;
            margin: 12px 0;
        }

        .ai-readable-table th {
            background: #172235;
            color: #e5c45c;
            text-align: left;
        }

        .ai-readable-table th,
        .ai-readable-table td {
            border: 1px solid #526078;
            padding: 10px;
        }

        #console-body .ai-readable-table td {
            color: #f5f3ed;
        }

        #plan-results-body {
            color: #263044;
            line-height: 1.7;
        }

        #plan-results-body h4 {
            color: #9a7720;
            margin: 22px 0 10px;
            font-size: 17px;
        }

        #plan-results-body p,
        #plan-results-body li {
            line-height: 1.7;
            margin-bottom: 8px;
        }

        #plan-results-body ul {
            padding-left: 24px;
        }

        #plan-results-body .ai-readable-table td {
            color: #263044;
            border-color: #ddd;
        }

        #plan-results-body .ai-readable-table th {
            background: #172235;
            color: #f5d77b;
        }

        #plan-results-body strong {
            color: #172235;
        }

        #plan-results-body hr,
        #console-body hr {
            border: 0;
            border-top: 1px solid #888;
            margin: 16px 0;
        }
    `;

    document.head.appendChild(style);
}


// Navigation
document.querySelectorAll("[data-tab]").forEach(button => {
    button.addEventListener("click", function (e) {
        e.preventDefault();

        const tab = this.dataset.tab;

        document.querySelectorAll(".panel").forEach(panel => {
            panel.classList.remove("active");
        });

        document.getElementById("panel-" + tab)?.classList.add("active");

        document.querySelectorAll(".nav-link").forEach(link => {
            link.classList.toggle("active", link.dataset.tab === tab);
        });
    });
});


// Populate AI event dropdown
function populateAIEventSelect() {
    const select = document.getElementById("ai-event-select");

    if (!select) return;

    const selected = select.value;

    select.innerHTML = '<option value="">Select an event</option>';

    events.forEach(event => {
        const option = document.createElement("option");
        option.value = event.id;
        option.textContent = event.name;
        select.appendChild(option);
    });

    if (events.some(event => event.id === selected)) {
        select.value = selected;
    } else if (events.length > 0) {
        select.value = events[0].id;
    }

    document.getElementById("btn-run-ai").disabled = !select.value;
}


// Enable AI button when event is selected
document.getElementById("ai-event-select").addEventListener("change", function () {
    document.getElementById("btn-run-ai").disabled = !this.value;
});



// Load events from MongoDB

async function loadEvents() {
    try {
        events = await apiRequest("/api/events");
        console.log("Event data:", events);

        populateAIEventSelect();
        populateGuestEventSelect();
        populateBudgetEventSelect();
        populateAnalyticsEventSelect();
        

        displayEvents();
        updateDashboard();
        filterEvents();

    } catch (error) {
        showToast(error.message, "error");
        console.error(error);
    }
}



// Update dashboard
function updateDashboard() {
    document.getElementById("stat-val-total").textContent = events.length;

    const upcoming = events.filter(event => event.date >= todayDate());

    document.getElementById("stat-val-upcoming").textContent = upcoming.length;

    document.getElementById("stat-val-guests").textContent =
        events.reduce((total, event) => total + Number(event.guests), 0);

    const totalBudget = events.reduce(
        (total, event) => total + Number(event.budget), 0
    );

    document.getElementById("stat-val-budget").textContent =
        formatBudget(totalBudget);

    const list = document.getElementById("dash-upcoming-list");
    list.innerHTML = "";

    upcoming.sort((a, b) => a.date.localeCompare(b.date));

    if (upcoming.length === 0) {
        list.textContent = "No upcoming events.";
        return;
    }

    upcoming.slice(0, 5).forEach(event => {
        const item = document.createElement("div");
        item.className = "dash-event-item";

        const date = document.createElement("div");
        date.className = "dash-event-date";
        date.textContent = event.date;

        const info = document.createElement("div");
        info.className = "dash-event-info";

        const name = document.createElement("h4");
        name.textContent = event.name;

        const location = document.createElement("p");
        location.textContent = event.location;

        info.append(name, location);
        item.append(date, info);
        list.appendChild(item);
    });
}


// Display events
function displayEvents() {
    const list = document.getElementById("events-grid");

    if (!list) return;

    list.innerHTML = "";

    if (events.length === 0) {
        list.textContent = "No events created yet.";
        return;
    }

    events.forEach(event => {
        const card = document.createElement("div");
        card.className = "event-card";

        const header = document.createElement("div");
        header.className = "event-card-header";

        const name = document.createElement("h3");
        name.className = "event-card-title";
        name.textContent = event.name;

        const type = document.createElement("p");
        type.className = "event-card-type";
        type.textContent = event.type;

        header.append(name, type);

        const details = document.createElement("div");
        details.className = "event-card-meta";

        [
            "Date: " + event.date,
            "Location: " + event.location,
            "Guests: " + event.guests,
            "Budget: " + formatBudget(event.budget)
        ].forEach(value => {
            const item = document.createElement("p");
            item.className = "event-meta-item";
            item.textContent = value;
            details.appendChild(item);
        });

        const actions = document.createElement("div");
        actions.className = "event-card-actions";

        const editButton = document.createElement("button");
        editButton.className = "btn-primary";
        editButton.textContent = "Edit";
        editButton.addEventListener("click", () => editEvent(event.id));

        const deleteButton = document.createElement("button");
        deleteButton.className = "btn-danger";
        deleteButton.textContent = "Delete";
        deleteButton.addEventListener("click", () => deleteEvent(event.id));

        actions.append(editButton, deleteButton);
        card.append(header, details, actions);
        list.appendChild(card);
    });
}


// Search and filter
function filterEvents() {
    const search = document.getElementById("event-search").value.toLowerCase();
    const type = document.getElementById("filter-type").value;
    const status = document.getElementById("filter-status").value;

    document.querySelectorAll(".event-card").forEach((card, index) => {
        const event = events[index];

        if (!event) return;

        const matchesSearch =
            event.name.toLowerCase().includes(search) ||
            event.location.toLowerCase().includes(search);

        const matchesType = !type || event.type === type;

        const isUpcoming = event.date >= todayDate();

        const matchesStatus =
            !status ||
            (status === "upcoming" && isUpcoming) ||
            (status === "completed" && !isUpcoming);

        card.style.display =
            matchesSearch && matchesType && matchesStatus ? "" : "none";
    });
}

document.getElementById("event-search").addEventListener("input", filterEvents);
document.getElementById("filter-type").addEventListener("change", filterEvents);
document.getElementById("filter-status").addEventListener("change", filterEvents);


// Delete event
async function deleteEvent(id) {
    if (!confirm("Are you sure you want to delete this event?")) return;

    try {
        await apiRequest(`/api/events/${id}`, {
            method: "DELETE"
        });

        showToast("Event deleted successfully!", "success");
        await loadEvents();

    } catch (error) {
        showToast(error.message, "error");
    }
}


// Load an existing event into the wizard for editing
function editEvent(id) {
    const event = events.find(item => item.id === id);

    if (!event) {
        showToast("Event not found. Please refresh and try again.", "error");
        return;
    }

    editingEventId = id;

    document.getElementById("ev-name").value = event.name || "";
    document.getElementById("ev-type").value = event.type || "";
    document.getElementById("ev-date").value = event.date || "";
    document.getElementById("ev-time").value = event.time || "18:00";
    document.getElementById("ev-location").value = event.location || "";
    document.getElementById("ev-desc").value = event.description || "";
    document.getElementById("ev-guests").value = event.guests ?? "";
    document.getElementById("ev-budget").value = event.budget ?? "";

    const priority = event.priority || "balanced";
    const priorityInput = document.querySelector(
        `input[name="priority"][value="${priority}"]`
    );

    if (priorityInput) {
        priorityInput.checked = true;
    }

    const agents = event.agents || {};
    ["venue", "vendor", "budget", "comms", "tasks"].forEach(agent => {
        const checkbox = document.getElementById("agent-" + agent);

        if (checkbox) {
            checkbox.checked = agents[agent] !== false;
            document.getElementById("atog-" + agent)
                ?.classList.toggle("active", checkbox.checked);
        }
    });

    const submitButton = document.getElementById("wizard-submit");
    submitButton.textContent = "Update Event";

    showStep(1);

    // Find and open the tab that contains the event wizard.
    const wizardPanel = document.getElementById("wizard-step-1");
    const wizardTab = [...document.querySelectorAll("[data-tab]")].find(button => {
        const panel = document.getElementById("panel-" + button.dataset.tab);
        return panel && wizardPanel && panel.contains(wizardPanel);
    });

    wizardTab?.click();

    window.scrollTo({ top: 0, behavior: "smooth" });

    showToast("Event details loaded. Make your changes and save.", "info");
}


// Reset the wizard after creating or updating an event
function resetEventForm() {
    editingEventId = null;

    document.getElementById("ev-name").value = "";
    document.getElementById("ev-type").selectedIndex = 0;
    document.getElementById("ev-date").value = "";
    document.getElementById("ev-time").value = "";
    document.getElementById("ev-location").value = "";
    document.getElementById("ev-desc").value = "";
    document.getElementById("ev-guests").value = "";
    document.getElementById("ev-budget").value = "";

    const balancedPriority = document.querySelector(
        'input[name="priority"][value="balanced"]'
    );

    if (balancedPriority) {
        balancedPriority.checked = true;
    }

    ["venue", "vendor", "budget", "comms", "tasks"].forEach(agent => {
        const checkbox = document.getElementById("agent-" + agent);

        if (checkbox) {
            checkbox.checked = true;
            document.getElementById("atog-" + agent)
                ?.classList.add("active");
        }
    });

    document.getElementById("wizard-submit").innerHTML = defaultWizardSubmitHTML;
    showStep(1);
}


// Event creation wizard
function showStep(step) {
    currentStep = step;

    document.querySelectorAll(".wizard-panel").forEach(panel => {
        panel.classList.remove("active");
    });

    document.querySelectorAll(".wizard-step").forEach(item => {
        const number = Number(item.dataset.step);

        item.classList.toggle("active", number === step);
        item.classList.toggle("completed", number < step);
    });

    document.querySelectorAll(".wizard-line").forEach((line, index) => {
        line.classList.toggle("active", index < step - 1);
    });

    document.getElementById("wizard-step-" + step)?.classList.add("active");
}

document.getElementById("wizard-next-1").addEventListener("click", () => showStep(2));
document.getElementById("wizard-next-2").addEventListener("click", () => showStep(3));
document.getElementById("wizard-back-2").addEventListener("click", () => showStep(1));
document.getElementById("wizard-back-3").addEventListener("click", () => showStep(2));


// Agent selection
["venue", "vendor", "budget", "comms", "tasks"].forEach(agent => {
    const checkbox = document.getElementById("agent-" + agent);

    if (!checkbox) return;

    checkbox.addEventListener("change", () => {
        document.getElementById("atog-" + agent)
            ?.classList.toggle("active", checkbox.checked);
    });
});


// Create event
document.getElementById("wizard-submit").addEventListener("click", async () => {
    const event = {
        name: document.getElementById("ev-name").value.trim(),
        type: document.getElementById("ev-type").value,
        date: document.getElementById("ev-date").value,
        time: document.getElementById("ev-time").value || "18:00",
        location: document.getElementById("ev-location").value.trim(),
        description: document.getElementById("ev-desc").value.trim(),
        guests: Number(document.getElementById("ev-guests").value),
        budget: Number(document.getElementById("ev-budget").value),
        priority: document.querySelector('input[name="priority"]:checked')?.value || "balanced",
        agents: {
            venue: document.getElementById("agent-venue").checked,
            vendor: document.getElementById("agent-vendor").checked,
            budget: document.getElementById("agent-budget").checked,
            comms: document.getElementById("agent-comms").checked,
            tasks: document.getElementById("agent-tasks").checked
        }
    };

    if (!event.name || !event.type || !event.date || !event.location ||
        event.guests < 1 || event.budget <= 0) {
        showToast("Please enter valid event details.", "error");
        return;
    }

    try {
        const isEditing = Boolean(editingEventId);
        const url = isEditing
            ? `/api/events/${editingEventId}`
            : "/api/events";

        await apiRequest(url, {
            method: isEditing ? "PUT" : "POST",
            body: JSON.stringify(event)
        });

        showToast(
            isEditing
                ? "Event updated successfully!"
                : "Event created successfully!",
            "success"
        );

        resetEventForm();
        await loadEvents();

        document.querySelector('[data-tab="my-events"]')?.click();

    } catch (error) {
        showToast(error.message, "error");
        console.error(error);
    }
});



// -------------------- Guest Management --------------------

let guests = [];
let selectedGuestEventId = "";

function populateGuestEventSelect() {
    const select = document.getElementById("guest-event-select");
    if (!select) return;

    const previousValue = select.value || selectedGuestEventId;
    select.innerHTML = '<option value="">— Select an event —</option>';

    events.forEach(event => {
        const option = document.createElement("option");
        option.value = event.id;
        option.textContent = event.name;
        select.appendChild(option);
    });

    if (events.some(event => event.id === previousValue)) {
        select.value = previousValue;
    } else {
        select.value = "";
    }

    selectedGuestEventId = select.value;
    updateGuestPanelVisibility();
}

function updateGuestPanelVisibility() {
    const content = document.getElementById("guest-content");
    const emptyState = document.getElementById("guest-empty-state");
    const hasEvent = Boolean(selectedGuestEventId);

    if (content) content.style.display = hasEvent ? "block" : "none";
    if (emptyState) emptyState.style.display = hasEvent ? "none" : "block";
}

async function loadGuests(eventId) {
    if (!eventId) {
        guests = [];
        renderGuests();
        return;
    }

    try {
        guests = await apiRequest(`/api/guests/${eventId}`);
        renderGuests();
    } catch (error) {
        showToast(error.message || "Could not load guests.", "error");
        console.error("Load guests error:", error);
    }
}

function renderGuests() {
    const tbody = document.getElementById("guest-tbody");
    if (!tbody) return;

    const filter = document.getElementById("filter-rsvp")?.value || "";
    const confirmed = guests.filter(guest => guest.rsvp === "confirmed").length;
    const pending = guests.filter(guest => guest.rsvp === "pending").length;
    const declined = guests.filter(guest => guest.rsvp === "declined").length;

    document.getElementById("rsvp-confirmed").textContent = confirmed;
    document.getElementById("rsvp-pending").textContent = pending;
    document.getElementById("rsvp-declined").textContent = declined;
    document.getElementById("rsvp-total").textContent = guests.length;

    const visibleGuests = guests.filter(guest => !filter || guest.rsvp === filter);
    tbody.innerHTML = "";

    if (visibleGuests.length === 0) {
        const row = document.createElement("tr");
        const cell = document.createElement("td");
        cell.colSpan = 5;
        cell.className = "table-empty";
        cell.textContent = guests.length ? "No guests match this filter." : "No guests added yet.";
        row.appendChild(cell);
        tbody.appendChild(row);
        return;
    }

    visibleGuests.forEach(guest => {
        const row = document.createElement("tr");

        [guest.name || "", guest.email || "—", guest.phone || "—"].forEach(value => {
            const cell = document.createElement("td");
            cell.textContent = value;
            row.appendChild(cell);
        });

        const rsvpCell = document.createElement("td");
        const rsvpSelect = document.createElement("select");
        rsvpSelect.className = "filter-select-sm";
        ["pending", "confirmed", "declined"].forEach(status => {
            const option = document.createElement("option");
            option.value = status;
            option.textContent = status.charAt(0).toUpperCase() + status.slice(1);
            rsvpSelect.appendChild(option);
        });
        rsvpSelect.value = guest.rsvp || "pending";
        rsvpSelect.addEventListener("change", () => updateGuestRsvp(guest.id, rsvpSelect.value));
        rsvpCell.appendChild(rsvpSelect);
        row.appendChild(rsvpCell);

        const actionCell = document.createElement("td");
        const deleteButton = document.createElement("button");
        deleteButton.type = "button";
        deleteButton.className = "btn-danger";
        deleteButton.textContent = "Delete";
        deleteButton.addEventListener("click", () => deleteGuest(guest.id));
        actionCell.appendChild(deleteButton);
        row.appendChild(actionCell);

        tbody.appendChild(row);
    });
}

async function addGuest() {
    if (!selectedGuestEventId) {
        showToast("Please select an event first.", "error");
        return;
    }

    const nameInput = document.getElementById("g-name");
    const emailInput = document.getElementById("g-email");
    const phoneInput = document.getElementById("g-phone");
    const rsvpInput = document.getElementById("g-rsvp");

    const guest = {
        name: nameInput.value.trim(),
        email: emailInput.value.trim(),
        phone: phoneInput.value.trim(),
        rsvp: rsvpInput.value
    };

    if (!guest.name) {
        showToast("Please enter the guest's name.", "error");
        nameInput.focus();
        return;
    }

    const button = document.getElementById("btn-add-guest");
    button.disabled = true;

    try {
        await apiRequest(`/api/guests/${selectedGuestEventId}`, {
            method: "POST",
            body: JSON.stringify(guest)
        });

        nameInput.value = "";
        emailInput.value = "";
        phoneInput.value = "";
        rsvpInput.value = "pending";

        await loadGuests(selectedGuestEventId);
        showToast("Guest added successfully!", "success");
    } catch (error) {
        showToast(error.message || "Could not add guest.", "error");
        console.error("Add guest error:", error);
    } finally {
        button.disabled = false;
    }
}

async function updateGuestRsvp(guestId, rsvp) {
    try {
        await apiRequest(`/api/guests/${selectedGuestEventId}/${guestId}`, {
            method: "PATCH",
            body: JSON.stringify({ rsvp })
        });

        const guest = guests.find(item => item.id === guestId);
        if (guest) guest.rsvp = rsvp;
        renderGuests();
        showToast("RSVP status updated.", "success");
    } catch (error) {
        showToast(error.message || "Could not update RSVP.", "error");
        await loadGuests(selectedGuestEventId);
    }
}

async function deleteGuest(guestId) {
    if (!confirm("Are you sure you want to delete this guest?")) return;

    try {
        await apiRequest(`/api/guests/${selectedGuestEventId}/${guestId}`, {
            method: "DELETE"
        });

        await loadGuests(selectedGuestEventId);
        showToast("Guest deleted successfully.", "success");
    } catch (error) {
        showToast(error.message || "Could not delete guest.", "error");
        console.error("Delete guest error:", error);
    }
}

document.getElementById("guest-event-select").addEventListener("change", async function () {
    selectedGuestEventId = this.value;
    updateGuestPanelVisibility();
    document.getElementById("filter-rsvp").value = "";
    await loadGuests(selectedGuestEventId);
});

document.getElementById("btn-add-guest").addEventListener("click", addGuest);
document.getElementById("filter-rsvp").addEventListener("change", renderGuests);


// Generate AI guest reminders
document.getElementById("btn-send-reminders")?.addEventListener("click", async () => {
    const button = document.getElementById("btn-send-reminders");
    const output = document.getElementById("reminder-output");
    const event = events.find(item => item.id === selectedGuestEventId);

    if (!event) {
        showToast("Please select an event first.", "error");
        return;
    }

    if (!output) {
        console.error("Reminder output element #reminder-output was not found.");
        showToast("Reminder output area is missing from the page.", "error");
        return;
    }

    const pendingCount = guests.filter(guest => guest.rsvp === "pending").length;

    button.disabled = true;
    const originalText = button.textContent;
    button.textContent = "Generating...";
    output.textContent = "Generating AI reminders. Please wait...";

    try {
        const result = await apiRequest("/api/ai/reminders", {
            method: "POST",
            body: JSON.stringify({
                eventName: event.name,
                eventDate: event.date,
                eventLocation: event.location,
                pendingCount: pendingCount
            })
        });

        if (!result.reminders) {
            throw new Error("The AI returned an empty reminder response.");
        }

        const safeText = result.reminders
         .replace(/&/g, "&amp;")
         .replace(/</g, "&lt;")
         .replace(/>/g, "&gt;")
         .replace(/\*\*(.*?)\*\*/g, "<strong>$1</strong>")
         .replace(/^- /gm, "• ")
         .replace(/\n/g, "<br>");

         output.innerHTML = safeText;
         output.style.display = "block";
         window.latestReminderDraft = result.reminders;
         window.latestReminderEventId = selectedGuestEventId;
         showEmailReviewPanel();
        showToast("AI reminders generated successfully!", "success");
    } catch (error) {
        console.error("Generate reminders error:", error);
        output.textContent = error.message || "Could not generate AI reminders.";
        showToast(error.message || "Could not generate AI reminders.", "error");
    } finally {
        button.disabled = false;
        button.textContent = originalText;
    }
});


// AI Planner
document.getElementById("btn-run-ai").addEventListener("click", async () => {
    const eventId = document.getElementById("ai-event-select").value;
    const event = events.find(item => item.id === eventId);

    if (!event) {
        showToast("Please select an event first.", "error");
        return;
    }

    const button = document.getElementById("btn-run-ai");
    const idle = document.getElementById("ai-idle-state");
    const consoleBox = document.getElementById("ai-active-console");
    const consoleBody = document.getElementById("console-body");
    const planResults = document.getElementById("ai-plan-results");
    const planBody = document.getElementById("plan-results-body");

    const agents = event.agents || {};

    const anyEnabled = Object.values(agents).some(Boolean);

    const selectedAgents = anyEnabled ? agents : {
        venue: true,
        vendor: true,
        budget: true,
        comms: true,
        tasks: true
    };

    button.disabled = true;
    button.textContent = "Generating Plan...";

    idle.style.display = "none";
    consoleBox.style.display = "block";
    planResults.style.display = "none";

    consoleBody.innerHTML = "";
    planBody.innerHTML = "";

    document.getElementById("console-event-name").textContent = event.name;

    const outputBoxes = {};

    try {
        const response = await fetch(API + "/api/ai/plan", {
            method: "POST",
            headers: {
                "Content-Type": "application/json"
            },
            body: JSON.stringify({
                eventId: event.id,
                event: {
                    ...event,
                    agents: selectedAgents
                }
            })
        });

        if (!response.ok) {
            const error = await response.json();
            throw new Error(error.detail || "AI request failed");
        }

        if (!response.body) {
            throw new Error("AI response stream is unavailable.");
        }

        const reader = response.body.getReader();
        const decoder = new TextDecoder();

        let buffer = "";

        async function processMessage(message) {
            const line = message.split(/\r?\n/)
                .find(item => item.startsWith("data: "));

            if (!line) return;

            const data = line.slice(6);

            if (data === "[DONE]") return;

            const result = JSON.parse(data);

            // Agent started
            if (result.type === "agent_start") {
                const section = document.createElement("div");
                section.className = "ai-agent-output";

                const heading = document.createElement("h4");
                heading.textContent = result.label;

                const content = document.createElement("div");
                content.textContent = "Generating...";

                section.append(heading, content);
                consoleBody.appendChild(section);

                outputBoxes[result.agentId] = {
                    element: content,
                    text: ""
                };
            }

            // Receive AI response
            if (result.type === "chunk") {
                const output = outputBoxes[result.agentId];

                if (output) {
                    output.text += result.chunk;
                    output.element.textContent = output.text;
                }
            }

            // Agent completed
            if (result.type === "agent_done") {
                const output = outputBoxes[result.agentId];

                if (output) {
                    output.element.innerHTML = formatAIText(output.text);
                }
            }

            // Agent failed
            if (result.type === "agent_error") {
                const output = outputBoxes[result.agentId];

                if (output) {
                    output.element.textContent =
                        "This agent could not generate a response. Please check backend logs.";
                }
            }

            // Complete plan
            if (result.type === "complete") {
                const plan = result.plan;

                planBody.innerHTML = "";

                Object.entries(plan).forEach(([key, value]) => {
                    if (typeof value !== "string") return;

                    if (["eventId", "status", "createdAt", "generatedAt"].includes(key)) {
                        return;
                    }

                    const section = document.createElement("div");

                    const heading = document.createElement("h4");
                    heading.textContent = key
                        .replace(/([A-Z])/g, " $1")
                        .replace(/^./, char => char.toUpperCase());

                    const content = document.createElement("div");
                    content.innerHTML = formatAIText(value);

                    section.append(heading, content);
                    planBody.appendChild(section);
                });

                planResults.style.display = "block";

                showToast(
                    plan.status === "completed"
                        ? "AI plan generated successfully!"
                        : "AI plan generated with some agent failures.",
                    plan.status === "completed" ? "success" : "info"
                );
            }
        }

        while (true) {
            const { value, done } = await reader.read();

            if (done) break;

            buffer += decoder.decode(value, { stream: true });

            const messages = buffer.split(/\r?\n\r?\n/);
            buffer = messages.pop();

            for (const message of messages) {
                await processMessage(message);
            }
        }

        buffer += decoder.decode();

        if (buffer.trim()) {
            await processMessage(buffer);
        }

    } catch (error) {
        console.error(error);
        showToast(error.message, "error");

    } finally {
        button.disabled = false;
        button.innerHTML = '<i class="fas fa-robot"></i> Run AI Planner';
    }
});


// Expand and collapse AI plan
document.getElementById("btn-toggle-plan").addEventListener("click", () => {
    const body = document.getElementById("plan-results-body");
    const icon = document.getElementById("toggle-icon");

    const isHidden = body.style.display === "none";

    body.style.display = isHidden ? "block" : "none";

    icon.className = isHidden
        ? "fas fa-chevron-down"
        : "fas fa-chevron-up";
});


// Start application
addAIStyles();

document.getElementById("ev-date").min = todayDate();

["venue", "vendor", "budget", "comms", "tasks"].forEach(agent => {
    const checkbox = document.getElementById("agent-" + agent);

    if (checkbox) {
        document.getElementById("atog-" + agent)
            ?.classList.toggle("active", checkbox.checked);
    }
});

showStep(1);
loadEvents();

// ---------------- Email Reminders ----------------

function showEmailReviewPanel() {
    const output = document.getElementById("reminder-output");
    if (!output || !window.latestReminderDraft) return;

    let panel = document.getElementById("email-review-panel");

    if (!panel) {
        panel = document.createElement("div");
        panel.id = "email-review-panel";
        output.insertAdjacentElement("afterend", panel);
    }

    const eligibleGuests = guests.filter(
        guest => guest.rsvp === "pending" && guest.email?.trim()
    );

    panel.innerHTML = "";

    const heading = document.createElement("h3");
    heading.textContent = "Review Email Reminders";
    panel.appendChild(heading);

    const info = document.createElement("p");
    info.textContent =
        `${eligibleGuests.length} pending guest(s) have an email address.`;
    panel.appendChild(info);

    const selectAllLabel = document.createElement("label");
    const selectAll = document.createElement("input");
    selectAll.type = "checkbox";
    selectAll.id = "email-select-all";
    selectAll.checked = true;
    selectAllLabel.append(selectAll, " Select all eligible guests");
    panel.appendChild(selectAllLabel);

    const guestList = document.createElement("div");
    guestList.id = "email-guest-list";

    eligibleGuests.forEach(guest => {
        const label = document.createElement("label");
        label.style.display = "block";
        label.style.margin = "8px 0";

        const checkbox = document.createElement("input");
        checkbox.type = "checkbox";
        checkbox.className = "email-guest-checkbox";
        checkbox.value = guest.id;
        checkbox.checked = true;

        label.append(
            checkbox,
            ` ${guest.name} (${guest.email})`
        );

        guestList.appendChild(label);
    });

    panel.appendChild(guestList);

    selectAll.addEventListener("change", () => {
        document.querySelectorAll(".email-guest-checkbox")
            .forEach(box => box.checked = selectAll.checked);
    });

    const subjectLabel = document.createElement("p");
    subjectLabel.textContent = "Email Subject";
    panel.appendChild(subjectLabel);

    const subject = document.createElement("input");
    subject.id = "email-subject";
    subject.type = "text";
    subject.value = "Reminder: " +
        (events.find(e => e.id === window.latestReminderEventId)?.name || "Upcoming Event");
    subject.style.width = "100%";
    panel.appendChild(subject);

    const messageLabel = document.createElement("p");
    messageLabel.textContent = "Email Message";
    panel.appendChild(messageLabel);

    const message = document.createElement("textarea");
    message.id = "email-message";
    message.value = window.latestReminderDraft;
    message.rows = 10;
    message.style.width = "100%";
    panel.appendChild(message);

    const sendButton = document.createElement("button");
    sendButton.id = "btn-send-email";
    sendButton.className = "btn-primary";
    sendButton.textContent = "Send Email Reminders";
    sendButton.disabled = eligibleGuests.length === 0;
    panel.appendChild(sendButton);

    const resultArea = document.createElement("div");
    resultArea.id = "email-send-results";
    resultArea.style.marginTop = "15px";
    panel.appendChild(resultArea);

    sendButton.addEventListener("click", sendEmailReminders);
}

async function sendEmailReminders() {
    const selectedIds = Array.from(
        document.querySelectorAll(".email-guest-checkbox:checked")
    ).map(box => box.value);

    const subject = document.getElementById("email-subject").value.trim();
    const message = document.getElementById("email-message").value.trim();
    const button = document.getElementById("btn-send-email");
    const resultArea = document.getElementById("email-send-results");

    if (!selectedIds.length) {
        showToast("Please select at least one guest.", "error");
        return;
    }

    if (!subject || !message) {
        showToast("Please enter an email subject and message.", "error");
        return;
    }

    const confirmed = confirm(
        `Send this email to ${selectedIds.length} selected guest(s)?`
    );

    if (!confirmed) return;

    button.disabled = true;
    button.textContent = "Sending...";
    resultArea.textContent = "Sending emails. Please wait...";

    try {
        const result = await apiRequest("/api/email/send-reminders", {
            method: "POST",
            body: JSON.stringify({
                eventId: window.latestReminderEventId,
                guestIds: selectedIds,
                subject: subject,
                message: message
            })
        });

        resultArea.innerHTML = "";

        result.results.forEach(item => {
            const row = document.createElement("p");
            row.textContent =
                `${item.name} (${item.email || "No email"}): ${item.status} - ${item.message}`;
            resultArea.appendChild(row);
        });

        const sentCount = result.results.filter(
            item => item.status === "sent"
        ).length;

        showToast(`${sentCount} email(s) sent successfully.`, "success");

    } catch (error) {
        console.error("Email sending error:", error);
        resultArea.textContent = error.message || "Could not send emails.";
        showToast(error.message || "Could not send emails.", "error");

    } finally {
        button.disabled = false;
        button.textContent = "Send Email Reminders";
    }
}

// -------------------- Budget Management --------------------

let expenses = [];
let selectedBudgetEventId = "";

const budgetCategories = ["venue", "catering", "decor", "av", "misc"];

function populateBudgetEventSelect() {
    const select = document.getElementById("budget-event-select");
    if (!select) return;

    const previousValue = select.value || selectedBudgetEventId;

    select.innerHTML = '<option value="">Select an event</option>';

    events.forEach(event => {
        const option = document.createElement("option");
        option.value = event.id;
        option.textContent = event.name;
        select.appendChild(option);
    });

    selectedBudgetEventId = events.some(
        event => event.id === previousValue
    ) ? previousValue : (events[0]?.id || "");

    select.value = selectedBudgetEventId;

    updateBudgetVisibility();

    if (selectedBudgetEventId) {
        loadExpenses(selectedBudgetEventId);
    } else {
        expenses = [];
        renderBudget();
    }
}

function updateBudgetVisibility() {
    const content = document.getElementById("budget-content");
    const empty = document.getElementById("budget-empty-state");
    const hasEvent = Boolean(selectedBudgetEventId);

    if (content) content.style.display = hasEvent ? "block" : "none";
    if (empty) empty.style.display = hasEvent ? "none" : "block";
}

async function loadExpenses(eventId) {
    if (!eventId) return;

    try {
        const result = await apiRequest(`/api/expenses/${eventId}`);
        expenses = result.items || [];
        renderBudget(result.allocated || {});
    } catch (error) {
        showToast(error.message || "Could not load expenses.", "error");
        console.error("Load expenses error:", error);
    }
}

function renderBudget(allocated = {}) {
    const event = events.find(item => item.id === selectedBudgetEventId);
    if (!event) return;

    const totalBudget = Number(event.budget) || 0;
    const totalSpent = expenses.reduce(
        (total, expense) => total + Number(expense.amount || 0), 0
    );
    const remaining = totalBudget - totalSpent;

    document.getElementById("exp-total").textContent =
        formatBudget(totalSpent);

    document.getElementById("exp-remaining").textContent =
        formatBudget(remaining);

    renderBudgetCategories(allocated, totalSpent);
    renderBudgetChart(totalBudget, totalSpent);
    renderExpenseTable();
}

function renderBudgetCategories(allocated, totalSpent) {
    const container = document.getElementById("budget-categories");
    if (!container) return;

    container.innerHTML = "";

    budgetCategories.forEach(category => {
        const categoryExpenses = expenses
            .filter(expense => expense.category === category)
            .reduce((sum, expense) => sum + Number(expense.amount || 0), 0);

        const categoryBudget = Number(allocated[category]) || 0;
        const percentage = categoryBudget > 0
            ? Math.min((categoryExpenses / categoryBudget) * 100, 100)
            : 0;

        const card = document.createElement("div");
        card.className = "budget-category-item";

        const heading = document.createElement("h4");
        heading.textContent =
            category.charAt(0).toUpperCase() + category.slice(1);

        const details = document.createElement("p");
        details.textContent =
            `${formatBudget(categoryExpenses)} spent / ${formatBudget(categoryBudget)} allocated`;

        const track = document.createElement("div");
        track.className = "budget-progress-track";

        const bar = document.createElement("div");
        bar.className = "budget-progress-bar";
        bar.style.width = percentage + "%";

        if (categoryExpenses > categoryBudget && categoryBudget > 0) {
            bar.style.background = "#dc5656";
        }

        track.appendChild(bar);
        card.append(heading, details, track);
        container.appendChild(card);
    });
}

function renderBudgetChart(totalBudget, totalSpent) {
    const canvas = document.getElementById("budget-chart");
    const legend = document.getElementById("budget-legend");

    if (!canvas || !legend) return;

    const ctx = canvas.getContext("2d");
    const spent = Math.max(totalSpent, 0);
    const remaining = Math.max(totalBudget - spent, 0);

    const width = canvas.clientWidth || 300;
    const height = 240;

    canvas.width = width * window.devicePixelRatio;
    canvas.height = height * window.devicePixelRatio;

    ctx.scale(window.devicePixelRatio, window.devicePixelRatio);
    ctx.clearRect(0, 0, width, height);

    const centerX = width / 2;
    const centerY = height / 2;
    const radius = 85;

    const values = [
        { label: "Spent", value: spent, color: "#d9a441" },
        { label: "Remaining", value: remaining, color: "#4b9b79" }
    ];

    const total = spent + remaining;

    if (total === 0) {
        ctx.beginPath();
        ctx.arc(centerX, centerY, radius, 0, Math.PI * 2);
        ctx.strokeStyle = "#dddddd";
        ctx.lineWidth = 24;
        ctx.stroke();
    } else {
        let startAngle = -Math.PI / 2;

        values.forEach(item => {
            if (item.value <= 0) return;

            const angle = (item.value / total) * Math.PI * 2;

            ctx.beginPath();
            ctx.arc(
                centerX, centerY, radius,
                startAngle, startAngle + angle
            );
            ctx.strokeStyle = item.color;
            ctx.lineWidth = 24;
            ctx.stroke();

            startAngle += angle;
        });
    }

    ctx.textAlign = "center";
    ctx.fillStyle = "#263044";
    ctx.font = "bold 17px Arial";
    ctx.fillText(formatBudget(totalSpent), centerX, centerY + 5);

    legend.innerHTML = "";

    values.forEach(item => {
        const row = document.createElement("p");
        row.textContent =
            `${item.label}: ${formatBudget(item.value)}`;
        row.style.margin = "5px 0";

        const dot = document.createElement("span");
        dot.style.display = "inline-block";
        dot.style.width = "10px";
        dot.style.height = "10px";
        dot.style.borderRadius = "50%";
        dot.style.background = item.color;
        dot.style.marginRight = "8px";

        row.prepend(dot);
        legend.appendChild(row);
    });
}

function renderExpenseTable() {
    const tbody = document.getElementById("expense-tbody");
    if (!tbody) return;

    tbody.innerHTML = "";

    if (expenses.length === 0) {
        const row = document.createElement("tr");
        const cell = document.createElement("td");
        cell.colSpan = 5;
        cell.textContent = "No expenses recorded yet.";
        cell.className = "table-empty";
        row.appendChild(cell);
        tbody.appendChild(row);
        return;
    }

    expenses.forEach(expense => {
        const row = document.createElement("tr");

        const values = [
            expense.description || "",
            expense.category || "",
            formatBudget(expense.amount),
            expense.date ? new Date(expense.date).toLocaleDateString("en-IN") : "—"
        ];

        values.forEach(value => {
            const cell = document.createElement("td");
            cell.textContent = value;
            row.appendChild(cell);
        });

        const actionCell = document.createElement("td");
        const deleteButton = document.createElement("button");

        deleteButton.type = "button";
        deleteButton.className = "btn-danger";
        deleteButton.textContent = "Delete";

        deleteButton.addEventListener("click", () => {
            deleteExpense(expense.id);
        });

        actionCell.appendChild(deleteButton);
        row.appendChild(actionCell);
        tbody.appendChild(row);
    });
}

async function addExpense() {
    const event = events.find(item => item.id === selectedBudgetEventId);

    if (!event) {
        showToast("Please select an event first.", "error");
        return;
    }

    const descriptionInput = document.getElementById("exp-desc");
    const categoryInput = document.getElementById("exp-category");
    const amountInput = document.getElementById("exp-amount");

    const description = descriptionInput.value.trim();
    const category = categoryInput.value;
    const amount = Number(amountInput.value);

    if (!description || !category || !Number.isFinite(amount) || amount <= 0) {
        showToast("Enter a description and a valid expense amount.", "error");
        return;
    }

    const button = document.getElementById("btn-add-expense");
    button.disabled = true;

    try {
        await apiRequest(`/api/expenses/${selectedBudgetEventId}`, {
            method: "POST",
            body: JSON.stringify({ description, category, amount })
        });

        descriptionInput.value = "";
        amountInput.value = "";

        await loadExpenses(selectedBudgetEventId);
        showToast("Expense added successfully!", "success");

    } catch (error) {
        showToast(error.message || "Could not add expense.", "error");
        console.error("Add expense error:", error);
    } finally {
        button.disabled = false;
    }
}

async function deleteExpense(expenseId) {
    if (!confirm("Are you sure you want to delete this expense?")) return;

    try {
        await apiRequest(
            `/api/expenses/${selectedBudgetEventId}/${expenseId}`,
            { method: "DELETE" }
        );

        await loadExpenses(selectedBudgetEventId);
        showToast("Expense deleted successfully.", "success");

    } catch (error) {
        showToast(error.message || "Could not delete expense.", "error");
    }
}


async function generateBudgetAnalysis() {
    const event = events.find(item => item.id === selectedBudgetEventId);

    if (!event) {
        showToast("Please select an event first.", "error");
        return;
    }

    const output = document.getElementById("ai-budget-analysis");
    const button = document.getElementById("btn-ai-budget");

    const categories = {};

    budgetCategories.forEach(category => {
        const allocated = Number(event.expenseAllocation?.[category]) || 0;

        const spent = expenses
            .filter(expense => expense.category === category)
            .reduce((sum, expense) => sum + Number(expense.amount || 0), 0);

        categories[category] = { allocated, spent };
    });

    const totalSpent = expenses.reduce(
        (sum, expense) => sum + Number(expense.amount || 0), 0
    );

    button.disabled = true;
    button.textContent = "Analyzing...";

    output.style.display = "block";
    output.textContent = "Generating AI budget analysis...";

    try {
        const result = await apiRequest("/api/ai/budget-analysis", {
            method: "POST",
            body: JSON.stringify({
                eventName: event.name,
                eventType: event.type,
                totalBudget: Number(event.budget),
                totalSpent,
                categories
            })
        });

        if (!result.analysis) {
            throw new Error("AI returned an empty analysis.");
        }

        output.innerHTML = formatAIText(result.analysis);
        output.style.display = "block";

        showToast("Budget analysis generated successfully!", "success");

    } catch (error) {
        output.style.display = "block";
        output.textContent =
            error.message || "Could not generate budget analysis.";

        showToast(error.message || "Could not generate budget analysis.", "error");
        console.error("Budget analysis error:", error);

    } finally {
        button.disabled = false;
        button.textContent = "AI Budget Analysis";
    }
}

// Budget event selection
document.getElementById("budget-event-select")
    ?.addEventListener("change", async function () {
        selectedBudgetEventId = this.value;
        updateBudgetVisibility();
        expenses = [];
        renderBudget();
        await loadExpenses(selectedBudgetEventId);
    });

// Budget buttons
document.getElementById("btn-add-expense")
    ?.addEventListener("click", addExpense);

document.getElementById("btn-ai-budget")
    ?.addEventListener("click", generateBudgetAnalysis);


// -------------------- Analytics --------------------

let selectedAnalyticsEventId = "";

// Populate Analytics event dropdown
function populateAnalyticsEventSelect() {
    const select = document.getElementById("analytics-event-select");

    if (!select) return;

    const previousValue = selectedAnalyticsEventId;

    select.innerHTML = '<option value="">— Select an event —</option>';

    events.forEach(event => {
        const option = document.createElement("option");
        option.value = event.id;
        option.textContent = event.name;
        select.appendChild(option);
    });

    selectedAnalyticsEventId = events.some(
        event => event.id === previousValue
    ) ? previousValue : "";

    select.value = selectedAnalyticsEventId;
}


// Handle Analytics event selection
document.getElementById("analytics-event-select")
    ?.addEventListener("change", async function () {

        selectedAnalyticsEventId = this.value;

        const content = document.getElementById("analytics-content");
        const emptyState = document.getElementById("analytics-empty-state");

        if (!selectedAnalyticsEventId) {
            content.style.display = "none";
            emptyState.style.display = "block";
            return;
        }

        content.style.display = "block";
        emptyState.style.display = "none";

        await loadAnalytics(selectedAnalyticsEventId);
    });


// Load Analytics data


function renderAnalyticsChart(allocated, expensesList) {
    const canvas = document.getElementById("analytics-chart");

    if (!canvas) return;

    const ctx = canvas.getContext("2d");

    const width = canvas.clientWidth || 460;
    const height = 240;
    const dpr = window.devicePixelRatio || 1;

    canvas.width = width * dpr;
    canvas.height = height * dpr;

    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, width, height);

    const categories = ["venue", "catering", "decor", "av", "misc"];

    const data = categories.map(category => {
        const budget = Number(allocated[category]) || 0;

        const spent = expensesList
            .filter(expense => expense.category === category)
            .reduce(
                (sum, expense) => sum + Number(expense.amount || 0),
                0
            );

        return {
            name: category.toUpperCase(),
            budget,
            spent
        };
    });

    const maxValue = Math.max(
        1,
        ...data.map(item => Math.max(item.budget, item.spent))
    );

    // Chart legend
    ctx.font = "12px Arial";
    ctx.fillStyle = "#d9a441";
    ctx.fillRect(12, 10, 10, 10);
    ctx.fillStyle = "#263044";
    ctx.fillText("Allocated", 27, 19);

    ctx.fillStyle = "#4b9b79";
    ctx.fillRect(110, 10, 10, 10);
    ctx.fillStyle = "#263044";
    ctx.fillText("Actual Spent", 125, 19);

    const labelWidth = 65;
    const chartWidth = width - labelWidth - 15;
    const rowHeight = 40;
    const startY = 35;

    // Draw chart bars
    data.forEach((item, index) => {
        const y = startY + index * rowHeight;

        ctx.fillStyle = "#263044";
        ctx.font = "11px Arial";
        ctx.textAlign = "left";
        ctx.fillText(item.name, 5, y + 15);

        // Allocated budget bar
        const budgetWidth = (item.budget / maxValue) * chartWidth;

        ctx.fillStyle = "#d9a441";
        ctx.fillRect(labelWidth, y + 2, budgetWidth, 9);

        // Actual spending bar
        const spentWidth = (item.spent / maxValue) * chartWidth;

        ctx.fillStyle = "#4b9b79";
        ctx.fillRect(labelWidth, y + 16, spentWidth, 9);
    });

    ctx.textAlign = "left";

    // Create hover tooltip
    let tooltip = document.getElementById("analytics-chart-tooltip");

    if (!tooltip) {
        tooltip = document.createElement("div");
        tooltip.id = "analytics-chart-tooltip";

        tooltip.style.cssText = `
            position: fixed;
            display: none;
            background: #263044;
            color: white;
            padding: 9px 13px;
            border-radius: 7px;
            font-size: 12px;
            line-height: 1.7;
            pointer-events: none;
            z-index: 9999;
            box-shadow: 0 4px 12px rgba(0,0,0,0.2);
            white-space: nowrap;
        `;

        document.body.appendChild(tooltip);
    }

    const formatAmount = amount =>
        "₹" + amount.toLocaleString("en-IN");

    // Detect cursor position over chart bars
    canvas.onmousemove = function (event) {
        const rect = canvas.getBoundingClientRect();

        const logicalWidth = canvas.width / dpr;
const logicalHeight = height;

const mouseX =
    (event.clientX - rect.left) * (logicalWidth / rect.width);

const mouseY =
    (event.clientY - rect.top) * (logicalHeight / rect.height);
        
        let hoveredItem = null;
        let hoveredType = "";

        data.forEach((item, index) => {
            const y = startY + index * rowHeight;

            const budgetWidth = (item.budget / maxValue) * chartWidth;
            const spentWidth = (item.spent / maxValue) * chartWidth;

            // Gold bar
            if (
                mouseX >= labelWidth &&
                mouseX <= labelWidth + budgetWidth &&
                mouseY >= y + 2 &&
                mouseY <= y + 11
            ) {
                hoveredItem = item;
                hoveredType = "Allocated";
            }

            // Green bar
            if (
                mouseX >= labelWidth &&
                mouseX <= labelWidth + spentWidth &&
                mouseY >= y + 16 &&
                mouseY <= y + 25
            ) {
                hoveredItem = item;
                hoveredType = "Actual Spent";
            }
        });

        if (hoveredItem) {
            tooltip.innerHTML = `
                <strong>${hoveredItem.name}</strong><br>
                ${hoveredType}: 
                <strong>${formatAmount(
                    hoveredType === "Allocated"
                        ? hoveredItem.budget
                        : hoveredItem.spent
                )}</strong>
            `;

            tooltip.style.display = "block";
            tooltip.style.left = (event.clientX + 12) + "px";
            tooltip.style.top = (event.clientY + 12) + "px";

            canvas.style.cursor = "pointer";
        } else {
            tooltip.style.display = "none";
            canvas.style.cursor = "default";
        }
    };

    canvas.onmouseleave = function () {
        tooltip.style.display = "none";
        canvas.style.cursor = "default";
    };
}

async function loadAnalytics(eventId) {
    // Render RSVP Breakdown Chart
function renderRSVPChart(guestsList) {
    const canvas = document.getElementById("rsvp-chart");
    const legend = document.getElementById("rsvp-chart-legend");

    if (!canvas || !legend) return;

    const ctx = canvas.getContext("2d");

    const statuses = [
        { name: "Confirmed", color: "#4b9b79", value: 0 },
        { name: "Pending", color: "#d9a441", value: 0 },
        { name: "Declined", color: "#e36b6b", value: 0 }
    ];

    guestsList.forEach(guest => {
        const status = statuses.find(
            item => item.name.toLowerCase() === guest.rsvp
        );

        if (status) status.value++;
    });

    const total = guestsList.length;

    ctx.clearRect(0, 0, canvas.width, canvas.height);

    let startAngle = -Math.PI / 2;

    statuses.forEach(status => {
        const sliceAngle = total > 0
            ? (status.value / total) * Math.PI * 2
            : 0;

        ctx.beginPath();
        ctx.arc(100, 100, 75, startAngle, startAngle + sliceAngle);
        ctx.arc(100, 100, 45, startAngle + sliceAngle, startAngle, true);
        ctx.closePath();

        ctx.fillStyle = status.color;
        ctx.fill();

        startAngle += sliceAngle;
    });

    // Center text
    ctx.fillStyle = "#263044";
    ctx.font = "bold 20px Arial";
    ctx.textAlign = "center";
    ctx.fillText(total, 100, 105);

    // Update legend
    legend.innerHTML = statuses.map(status => `
        <div class="legend-item">
            <span style="background:${status.color}"></span>
            ${status.name}: ${status.value}
        </div>
    `).join("");
}
    try {
        const event = events.find(item => item.id === eventId);

        if (!event) {
            throw new Error("Event not found.");
        }

        const [guestData, budgetData] = await Promise.all([
            apiRequest(`/api/guests/${eventId}`),
            apiRequest(`/api/expenses/${eventId}`)
        ]);

        const guestsList = Array.isArray(guestData)
            ? guestData
            : [];
            renderRSVPChart(guestsList);

        const expensesList = budgetData.items || [];
        const allocated = budgetData.allocated || {};

        renderAnalyticsChart(allocated, expensesList);
        // Calculate RSVP Confirmation Rate
const totalGuests = guestsList.length;

const confirmedGuests = guestsList.filter(
    guest => guest.rsvp === "confirmed"
).length;

const attendanceRate = totalGuests > 0
    ? Math.round((confirmedGuests / totalGuests) * 100)
    : 0;


// Calculate Budget Utilization
const totalSpent = expensesList.reduce(
    (total, expense) => total + Number(expense.amount || 0),
    0
);

const budgetUtilization = Number(event.budget) > 0
    ? Math.round((totalSpent / Number(event.budget)) * 100)
    : 0;
    // Calculate Efficiency Score
const budgetScore = Number(event.budget) > 0
    ? Math.max(0, Math.min(100,
        Math.round((Number(event.budget) / Math.max(totalSpent, Number(event.budget))) * 100)
    ))
    : 0;

const efficiencyScore = Math.round(
    (attendanceRate * 0.5) + (budgetScore * 0.5)
);
// Calculate Overall Rating
const respondedGuests = guestsList.filter(
    guest => guest.rsvp === "confirmed" || guest.rsvp === "declined"
).length;

const responseRate = totalGuests > 0
    ? (respondedGuests / totalGuests) * 100
    : 0;

const overallScore =
    (attendanceRate * 0.4) +
    (budgetScore * 0.3) +
    (responseRate * 0.3);

const overallRating = (overallScore / 20).toFixed(1);


// Update Analytics cards
document.getElementById("an-attendance").textContent =
    `${attendanceRate}%`;

document.getElementById("an-budget-util").textContent =
    `${budgetUtilization}%`;
document.getElementById("an-efficiency").textContent =
    `${efficiencyScore}/100`;
document.getElementById("an-rating").textContent =
    `${overallRating}/5 ⭐`;

        console.log("Analytics Event:", event);
        console.log("Analytics Guests:", guestsList);
        console.log("Analytics Budget:", budgetData);
        console.log("Analytics Expenses:", expensesList);

        showToast("Analytics data loaded successfully!", "success");

    } catch (error) {
        console.error("Analytics loading error:", error);
        showToast(error.message || "Could not load analytics.", "error");
    }
}


// -------------------- AI Analytics Report --------------------

async function generateAnalyticsReport() {
    const eventId = selectedAnalyticsEventId;
    const event = events.find(item => item.id === eventId);

    if (!event) {
        showToast("Please select an event first.", "error");
        return;
    }

    const button = document.getElementById("btn-generate-report");
    const output = document.getElementById("ai-report-container");
    const reportContent = document.getElementById("ai-report-content");

    button.disabled = true;
    button.textContent = "Generating Report...";

    output.style.display = "block";
    reportContent.textContent = "Generating your AI event report...";

    try {
        const [guestData, budgetData, planStatus] = await Promise.all([
            apiRequest(`/api/guests/${eventId}`),
            apiRequest(`/api/expenses/${eventId}`),
            apiRequest(`/api/ai/plan-status/${eventId}`)
        ]);

        const guestsList = Array.isArray(guestData) ? guestData : [];
        const expensesList = budgetData.items || [];

        const totalSpent = expensesList.reduce(
            (sum, expense) => sum + Number(expense.amount || 0),
            0
        );

        const confirmedGuests = guestsList.filter(
            guest => guest.rsvp === "confirmed"
        ).length;

        const reportData = {
            eventName: event.name,
            eventType: event.type,
            eventDate: event.date,
            eventLocation: event.location,
            expectedGuests: Number(event.guests) || 0,
            registeredGuests: guestsList.length,
            confirmedGuests: confirmedGuests,
            totalBudget: Number(event.budget) || 0,
            totalSpent: totalSpent,
            aiPlanGenerated: planStatus.generated
        };

        const response = await fetch(API + "/api/ai/report", {
            method: "POST",
            headers: {
                "Content-Type": "application/json"
            },
            body: JSON.stringify(reportData)
        });

        if (!response.ok) {
            const error = await response.json();
            throw new Error(error.detail || "Report request failed.");
        }

        if (!response.body) {
            throw new Error("Report stream is unavailable.");
        }

        const reader = response.body.getReader();
        const decoder = new TextDecoder();

        let buffer = "";
        let report = "";

        function processMessage(message) {
            const line = message.split(/\r?\n/)
                .find(item => item.startsWith("data: "));

            if (!line) return;

            const data = line.slice(6);

            if (data === "[DONE]") return;

            const result = JSON.parse(data);

            if (result.type === "error") {
                throw new Error(result.message);
            }

            if (typeof result.chunk === "string") {
                report += result.chunk;
                reportContent.innerHTML = formatAIText(report);
            }
        }

        while (true) {
            const { value, done } = await reader.read();

            if (done) break;

            buffer += decoder.decode(value, { stream: true });

            const messages = buffer.split(/\r?\n\r?\n/);
            buffer = messages.pop();

            messages.forEach(processMessage);
        }

        buffer += decoder.decode();

        if (buffer.trim()) {
            processMessage(buffer);
        }

        if (!report.trim()) {
            throw new Error("AI returned an empty report.");
        }

        showToast("AI event report generated successfully!", "success");

    } catch (error) {
        console.error("Analytics report error:", error);

        reportContent.textContent = error.message;
        showToast(error.message || "Could not generate report.", "error");

    } finally {
        button.disabled = false;
        button.innerHTML =
          '<i class="fas fa-wand-magic-sparkles"></i> Generate AI Report';
    }
}

// Connect the report button
document.getElementById("btn-generate-report")
    ?.addEventListener("click", generateAnalyticsReport);


// -------------------- Download AI Report as PDF --------------------

function downloadAnalyticsReport() {
    const reportContent = document.getElementById("ai-report-content");

    if (!reportContent || !reportContent.innerText.trim()) {
        showToast("Generate an AI report first.", "error");
        return;
    }

    const reportWindow = window.open("", "_blank");

    if (!reportWindow) {
        showToast("Please allow pop-ups to download the report.", "error");
        return;
    }

    reportWindow.document.write(`
        <!DOCTYPE html>
        <html>
        <head>
            <title>EventOrbit - AI Event Report</title>
            <style>
                body {
                    font-family: Arial, sans-serif;
                    padding: 35px;
                    color: #222;
                    line-height: 1.7;
                }

                h1 {
                    color: #b58b42;
                    border-bottom: 2px solid #b58b42;
                    padding-bottom: 12px;
                }

                h2, h3 {
                    margin-top: 25px;
                    color: #9b7433;
                }

                p, li {
                    font-size: 14px;
                }

                @media print {
                    body {
                        padding: 15px;
                    }
                }
            </style>
        </head>
        <body>
            <h1>EventOrbit - AI Event Performance Report</h1>
            ${reportContent.innerHTML}
            <p style="margin-top:35px;color:#888;">
                Generated by EventOrbit AI
            </p>
        </body>
        </html>
    `);

    reportWindow.document.close();

    reportWindow.onload = function () {
        reportWindow.focus();
        reportWindow.print();
    };
}

// Connect PDF button
document.getElementById("btn-download-report")
    ?.addEventListener("click", downloadAnalyticsReport);


