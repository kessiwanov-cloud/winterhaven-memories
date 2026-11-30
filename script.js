
"use strict";

// ==========================================
// MEMORIES OF WINTERHAVEN
// Warehouse 13 – Neon Christmas 2026/2027
// ==========================================

const db = window.supabase.createClient(
    CONFIG.SUPABASE_URL,
    CONFIG.SUPABASE_KEY
);

const BUCKET = "winterhaven-photos";
const ADMIN_UID = "fb67be3c-c465-43b2-9071-df99df101183";

let memories = [];
let selectedImages = [];
let previewUrls = [];
let turnstileToken = "";
let turnstileWidget = null;
let isAdmin = false;

const $ = id => document.getElementById(id);

// ==========================================
// INITIALISIERUNG
// ==========================================

document.addEventListener("DOMContentLoaded", async () => {
    setupForm();
    setupFilters();
    setupLightbox();
    setupTurnstile();
    setupAdmin();

    $("memory-date").min = CONFIG.EVENT_START;
    $("memory-date").max = CONFIG.EVENT_END;

    $("open-memory-form").disabled = false;

    await loadMemories();
});

// ==========================================
// HILFSFUNKTIONEN
// ==========================================

function escapeHtml(value) {
    return String(value ?? "").replace(/[&<>"']/g, char => ({
        "&": "&amp;",
        "<": "&lt;",
        ">": "&gt;",
        '"': "&quot;",
        "'": "&#39;"
    })[char]);
}

function formatDate(value) {
    if (!value) return "";

    return new Date(value + "T12:00:00")
        .toLocaleDateString("de-AT", {
            day: "numeric",
            month: "long",
            year: "numeric"
        });
}

function showMessage(message, type = "info") {
    const element = $("form-message");

    element.textContent = message;
    element.className = "form-message " + type;

    element.style.color =
        type === "error" ? "#ff9999" :
        type === "success" ? "#a4e8b0" :
        "#e5ca91";
}

// ==========================================
// ERINNERUNGEN LADEN
// ==========================================

async function loadMemories() {
    const gallery = $("memory-gallery");

    gallery.innerHTML = `
        <div class="loading-message">
            ❄ Unsere Wintererinnerungen werden geladen ...
        </div>
    `;

    try {
        const { data, error } = await db
            .from("memories")
            .select("*, memory_images(*)")
            .order("memory_date", { ascending: true });

        if (error) throw error;

        memories = data || [];

        await Promise.all(memories.map(async memory => {
            const images = memory.memory_images || [];

            images.sort((a, b) =>
                a.sort_order - b.sort_order
            );

            await Promise.all(images.map(async image => {
                const { data, error } = await db.storage
                    .from(BUCKET)
                    .createSignedUrl(
                        image.storage_path,
                        3600
                    );

                image.url = error ? "" : data.signedUrl;
            }));
        }));

        updateStatistics();
        updateFilters();
        renderMemories();

    } catch (error) {
        console.error("Ladefehler:", error);

        gallery.innerHTML = `
            <div class="loading-message">
                Die Wintererinnerungen konnten nicht
                geladen werden. Bitte lade die Seite neu.
            </div>
        `;
    }
}

// ==========================================
// STATISTIK
// ==========================================

function updateStatistics() {
    $("memory-count").textContent = memories.length;

    $("photo-count").textContent = memories.reduce(
        (total, memory) =>
            total + (memory.memory_images || []).length,
        0
    );

    $("player-count").textContent = new Set(
        memories.map(memory => memory.player_name)
            .filter(Boolean)
    ).size;
}

// ==========================================
// FILTER
// ==========================================

function setupFilters() {
    $("search").addEventListener(
        "input", renderMemories
    );

    ["player-filter", "location-filter", "sort-filter"]
        .forEach(id => {
            $(id).addEventListener(
                "change", renderMemories
            );
        });
}

function fillSelect(id, values, label) {
    const select = $(id);
    const previous = select.value;

    select.replaceChildren(new Option(label, ""));

    values.forEach(value => {
        select.add(new Option(value, value));
    });

    if (values.includes(previous)) {
        select.value = previous;
    }
}

function updateFilters() {
    const players = [...new Set([
        ...CONFIG.PLAYERS,
        ...memories.map(memory => memory.player_name)
    ])].filter(Boolean).sort();

    const locations = [...new Set(
        memories.map(memory => memory.location)
            .filter(Boolean)
    )].sort();

    fillSelect(
        "player-filter", players, "Alle Spieler"
    );

    fillSelect(
        "location-filter", locations, "Alle Schauplätze"
    );
}

// ==========================================
// GALERIE
// ==========================================

function renderMemories() {
    const gallery = $("memory-gallery");

    const search = $("search").value.toLowerCase();
    const player = $("player-filter").value;
    const location = $("location-filter").value;
    const sort = $("sort-filter").value;

    let filtered = memories.filter(memory => {
        const searchable = [
            memory.title,
            memory.characters,
            memory.description,
            memory.location,
            memory.player_name,
            memory.special_moment,
            memory.quote
        ].join(" ").toLowerCase();

        return searchable.includes(search)
            && (!player || memory.player_name === player)
            && (!location || memory.location === location);
    });

    filtered.sort((a, b) =>
        sort === "newest"
            ? b.memory_date.localeCompare(a.memory_date)
            : a.memory_date.localeCompare(b.memory_date)
    );

    if (!filtered.length) {
        gallery.innerHTML = `
            <div class="empty-state">
                <div class="empty-icon">❄</div>

                <h3>${memories.length
                    ? "Keine passenden Erinnerungen"
                    : "Unsere Geschichte beginnt"}</h3>

                <p>${memories.length
                    ? "Versuche andere Suchbegriffe oder Filter."
                    : "Hier ist Platz für eure schönsten Wintermomente."}</p>
            </div>
        `;

        return;
    }

    gallery.innerHTML = filtered.map(memory => {
        const images = (memory.memory_images || [])
            .filter(image => image.url);

        return `
            <article class="memory-card">

                <div class="memory-header">

                    <span class="memory-date">
                        📅 ${escapeHtml(formatDate(memory.memory_date))}
                    </span>

                    <h3>${escapeHtml(memory.title)}</h3>

                    <p class="memory-player">
                        ✨ ${escapeHtml(memory.player_name)}
                    </p>

                </div>

                <div class="memory-main">

                    <div class="memory-content">

                        ${memory.location ? `
                            <p>📍 <strong>Schauplatz:</strong>
                            ${escapeHtml(memory.location)}</p>
                        ` : ""}

                        ${memory.characters ? `
                            <p>👥 <strong>Charaktere:</strong>
                            ${escapeHtml(memory.characters)}</p>
                        ` : ""}

                        <h4>❄ Was ist passiert?</h4>

                        <p class="memory-description">${escapeHtml(memory.description.trim()).replace(/\n/g, "<br>")}</p>

                    </div>

                    <div class="memory-photos">

                        ${images.map(image => `
                            <button
                                type="button"
                                class="memory-photo"
                                data-image="${escapeHtml(image.url)}"
                                data-caption="${escapeHtml(image.caption || memory.title)}">

                                <img
                                    src="${escapeHtml(image.url)}"
                                    alt="${escapeHtml(image.caption || memory.title)}"
                                    loading="lazy">

                            </button>
                        `).join("")}

                    </div>

                </div>

                ${memory.special_moment ? `
                    <section class="memory-special">

                        <h4>❤️ Warum ist dieser Moment besonders?</h4>

                        <p>${escapeHtml(memory.special_moment.trim()).replace(/\n/g, "<br>")}</p>

                    </section>
                ` : ""}

                ${memory.quote ? `
                    <blockquote class="memory-quote">${escapeHtml(memory.quote.trim())}</blockquote>
                ` : ""}

            </article>
        `;
    }).join("");

    gallery.querySelectorAll("[data-image]")
        .forEach(button => {
            button.addEventListener("click", () => {
                $("lightbox-image").src =
                    button.dataset.image;

                $("lightbox-caption").textContent =
                    button.dataset.caption;

                $("lightbox").showModal();
            });
        });
}

// ==========================================
// FORMULAR
// ==========================================

function setupForm() {
    $("open-memory-form").addEventListener(
        "click", () => {
            $("memory-dialog").showModal();

            if (turnstileWidget !== null) {
                window.turnstile.reset(turnstileWidget);
            }
        }
    );

    $("close-memory-form").addEventListener(
        "click", () => $("memory-dialog").close()
    );

    $("memory-images").addEventListener(
        "change", previewImages
    );

    $("memory-form").addEventListener(
        "submit", submitMemory
    );
}

// ==========================================
// BILDERVORSCHAU
// ==========================================

function clearPreviews() {
    previewUrls.forEach(url =>
        URL.revokeObjectURL(url)
    );

    previewUrls = [];

    $("image-preview").replaceChildren();
}

function previewImages() {
    clearPreviews();

    selectedImages = [];

    const files = Array.from(
        $("memory-images").files
    );

    if (files.length > CONFIG.MAX_IMAGES) {
        showMessage(
            "Du darfst maximal fünf Bilder auswählen.",
            "error"
        );

        $("memory-images").value = "";
        return;
    }

    const allowedTypes = [
        "image/jpeg",
        "image/png",
        "image/webp",
        "image/gif"
    ];

    for (const file of files) {
        if (!allowedTypes.includes(file.type)) {
            showMessage(
                "Dieses Bildformat wird nicht unterstützt.",
                "error"
            );

            $("memory-images").value = "";
            return;
        }

        if (file.size > CONFIG.MAX_IMAGE_SIZE) {
            showMessage(
                "Ein Bild darf maximal 5 MB groß sein.",
                "error"
            );

            $("memory-images").value = "";
            return;
        }
    }

    selectedImages = files;

    files.forEach((file, index) => {
        const url = URL.createObjectURL(file);

        previewUrls.push(url);

        const preview = document.createElement("div");
        preview.className = "preview-item";

        const image = document.createElement("img");

        image.src = url;
        image.alt = file.name;

        const caption = document.createElement("input");

        caption.type = "text";
        caption.id = `caption-${index}`;
        caption.placeholder = "Bildbeschreibung (optional)";
        caption.maxLength = 200;

        preview.append(image, caption);

        $("image-preview").append(preview);
    });

    showMessage(
        `${files.length} Bild(er) ausgewählt.`
    );
}

// ==========================================
// CLOUDFLARE TURNSTILE
// ==========================================

function setupTurnstile(attempt = 0) {
    if (!window.turnstile) {
        if (attempt < 60) {
            setTimeout(
                () => setupTurnstile(attempt + 1),
                500
            );
        } else {
            showMessage(
                "Die Sicherheitsprüfung konnte nicht geladen werden.",
                "error"
            );
        }

        return;
    }

    if (turnstileWidget !== null) return;

    turnstileWidget = window.turnstile.render(
        "#turnstile-container",
        {
            sitekey: CONFIG.TURNSTILE_SITE_KEY,
            theme: "dark",

            callback: token => {
                turnstileToken = token;

                $("submit-memory").disabled = false;
            },

            "expired-callback": () => {
                turnstileToken = "";

                $("submit-memory").disabled = true;
            },

            "error-callback": () => {
                turnstileToken = "";

                $("submit-memory").disabled = true;

                showMessage(
                    "Die Sicherheitsprüfung ist fehlgeschlagen.",
                    "error"
                );
            }
        }
    );
}

// ==========================================
// ERINNERUNG SPEICHERN
// ==========================================

async function submitMemory(event) {
    event.preventDefault();

    if (!turnstileToken) {
        showMessage(
            "Bitte bestätige die Sicherheitsprüfung.",
            "error"
        );

        return;
    }

    if (!selectedImages.length) {
        showMessage(
            "Bitte füge mindestens ein Bild hinzu.",
            "error"
        );

        return;
    }

    const button = $("submit-memory");

    button.disabled = true;
    button.textContent = "❄ Erinnerung wird gespeichert ...";

    showMessage("Deine Erinnerung wird hochgeladen ...");

    try {
        const formData = new FormData($("memory-form"));

        formData.delete("images");

        formData.set(
            "turnstileToken", turnstileToken
        );

        selectedImages.forEach((file, index) => {
            formData.append("images", file);

            formData.set(
                `caption_${index}`,
                $(`caption-${index}`)?.value || ""
            );
        });

        const response = await fetch(
            `${CONFIG.SUPABASE_URL}/functions/v1/${CONFIG.UPLOAD_FUNCTION}`,
            {
                method: "POST",
                headers: {
                    apikey: CONFIG.SUPABASE_KEY
                },
                body: formData
            }
        );

        const result = await response.json();

        if (!response.ok || !result.success) {
            throw new Error(
                result.error ||
                "Die Erinnerung konnte nicht gespeichert werden."
            );
        }

        showMessage(
            "✨ Deine Wintererinnerung wurde verewigt!",
            "success"
        );

        $("memory-form").reset();

        selectedImages = [];

        clearPreviews();

        await loadMemories();

        setTimeout(() => {
            $("memory-dialog").close();
        }, 1200);

    } catch (error) {
        console.error("Uploadfehler:", error);

        showMessage(error.message, "error");

    } finally {
        turnstileToken = "";

        button.textContent = "✨ Erinnerung verewigen";
        button.disabled = true;

        if (turnstileWidget !== null) {
            window.turnstile.reset(turnstileWidget);
        }
    }
}

// ==========================================
// LIGHTBOX
// ==========================================

function setupLightbox() {
    $("close-lightbox").addEventListener(
        "click", () => $("lightbox").close()
    );

    $("lightbox").addEventListener(
        "click", event => {
            if (event.target === $("lightbox")) {
                $("lightbox").close();
            }
        }
    );

    $("lightbox").addEventListener(
        "close", () => {
            $("lightbox-image").removeAttribute("src");
        }
    );
}

// ==========================================
// ADMINISTRATION – WAREHOUSE 13
// ==========================================

function setupAdmin() {
    $("admin-login-button").addEventListener(
        "click", () => {
            showAdminMessage("");
            $("admin-dialog").showModal();
        }
    );

    $("close-admin-dialog").addEventListener(
        "click", () => {
            $("admin-dialog").close();
        }
    );

    $("admin-dialog").addEventListener(
        "close", () => {
            $("admin-password").value = "";
        }
    );

    $("admin-login-form").addEventListener(
        "submit", loginAdmin
    );

    $("admin-logout-button").addEventListener(
        "click", logoutAdmin
    );

    db.auth.onAuthStateChange((event, session) => {
        updateAdminState(session?.user || null);
    });
}

// ==========================================
// ADMIN-STATUS
// ==========================================

function updateAdminState(user) {
    isAdmin = Boolean(
        user && user.id === ADMIN_UID
    );

    $("admin-login-button").hidden = isAdmin;

    $("admin-logout-button").hidden = !isAdmin;

    $("admin-logout-button").textContent =
        "🔓 Administrator · Abmelden";
}

// ==========================================
// ADMIN-MELDUNGEN
// ==========================================

function showAdminMessage(message, type = "") {
    const element = $("admin-login-message");

    element.textContent = message;
    element.className = type;
}

// ==========================================
// ADMIN ANMELDEN
// ==========================================

async function loginAdmin(event) {
    event.preventDefault();

    const email = $("admin-email").value.trim();
    const password = $("admin-password").value;

    const button = $("admin-login-form")
        .querySelector('button[type="submit"]');

    button.disabled = true;
    button.textContent = "❄ Anmeldung läuft ...";

    showAdminMessage("");

    try {
        const { data, error } =
            await db.auth.signInWithPassword({
                email,
                password
            });

        if (error) {
            throw new Error(
                "Anmeldung fehlgeschlagen. Bitte überprüfe deine Zugangsdaten."
            );
        }

        if (data.user?.id !== ADMIN_UID) {
            await db.auth.signOut();

            throw new Error(
                "Dieses Konto besitzt keine Administratorrechte."
            );
        }

        updateAdminState(data.user);

        showAdminMessage(
            "✨ Erfolgreich als Administrator angemeldet.",
            "success"
        );

        $("admin-login-form").reset();

        setTimeout(() => {
            $("admin-dialog").close();
        }, 1000);

    } catch (error) {
        showAdminMessage(
            error.message,
            "error"
        );

    } finally {
        $("admin-password").value = "";

        button.disabled = false;
        button.textContent = "🔑 Anmelden";
    }
}

// ==========================================
// ADMIN ABMELDEN
// ==========================================

async function logoutAdmin() {
    const button = $("admin-logout-button");

    button.disabled = true;

    try {
        const { error } = await db.auth.signOut();

        if (error) throw error;

        updateAdminState(null);

    } catch (error) {
        alert(
            "Die Abmeldung ist fehlgeschlagen. Bitte versuche es erneut."
        );

    } finally {
        button.disabled = false;
    }
}
