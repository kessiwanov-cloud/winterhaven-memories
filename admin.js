
"use strict";

// ==========================================
// MEMORIES OF WINTERHAVEN
// ADMIN – ERINNERUNGSVERWALTUNG
// ==========================================

document.addEventListener("DOMContentLoaded", () => {

    createEditDialog();

    const gallery = $("memory-gallery");

    const observer = new MutationObserver(() => {
        updateAdminActions();
    });

    observer.observe(gallery, {
        childList: true
    });

    db.auth.onAuthStateChange(() => {
        setTimeout(updateAdminActions, 0);
    });

    updateAdminActions();

});

// ==========================================
// ADMIN-SCHALTFLÄCHEN
// ==========================================

function updateAdminActions() {

    document.querySelectorAll(".admin-actions")
        .forEach(element => element.remove());

    if (!isAdmin) return;

    const cards = document.querySelectorAll(".memory-card");

    const search = $("search").value.toLowerCase();
    const player = $("player-filter").value;
    const location = $("location-filter").value;
    const sort = $("sort-filter").value;

    const filtered = memories.filter(memory => {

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

    cards.forEach((card, index) => {

        const memory = filtered[index];

        if (!memory) return;

        const actions = document.createElement("div");

        actions.className = "admin-actions";

        const editButton = document.createElement("button");

        editButton.type = "button";
        editButton.className = "admin-edit-button";
        editButton.textContent = "✏️ Bearbeiten";

        editButton.addEventListener("click", () => {
            openEditDialog(memory.id);
        });

        const deleteButton = document.createElement("button");

        deleteButton.type = "button";
        deleteButton.className = "admin-delete-button";
        deleteButton.textContent = "🗑️ Löschen";

        deleteButton.addEventListener("click", () => {
            deleteMemory(memory.id, deleteButton);
        });

        actions.append(editButton, deleteButton);

        card.append(actions);

    });

}

// ==========================================
// BEARBEITUNGSFENSTER
// ==========================================

function createEditDialog() {

    const dialog = document.createElement("dialog");

    dialog.id = "edit-memory-dialog";
    dialog.className = "memory-dialog";

    dialog.innerHTML = `

        <div class="dialog-header">

            <h2>✏️ Erinnerung bearbeiten</h2>

            <button id="close-edit-dialog"
                class="close-button"
                type="button"
                aria-label="Schließen">×</button>

        </div>

        <form id="edit-memory-form">

            <input id="edit-memory-id" type="hidden">

            <label for="edit-player">Spieler *</label>
            <input id="edit-player"
                maxlength="100" required>

            <label for="edit-title">Titel *</label>
            <input id="edit-title"
                maxlength="150" required>

            <label for="edit-date">Datum (IC) *</label>
            <input id="edit-date"
                type="date" required>

            <label for="edit-location">Schauplatz</label>
            <input id="edit-location"
                maxlength="200">

            <label for="edit-characters">
                Beteiligte Charaktere
            </label>

            <input id="edit-characters"
                maxlength="500">

            <label for="edit-description">
                Was ist passiert? *
            </label>

            <textarea id="edit-description"
                rows="5" maxlength="5000"
                required></textarea>

            <label for="edit-special">
                Warum ist dieser Moment besonders?
            </label>

            <textarea id="edit-special"
                rows="4" maxlength="3000"></textarea>

            <label for="edit-quote">
                Passendes Zitat
            </label>

            <textarea id="edit-quote"
                rows="3" maxlength="1000"></textarea>

            <div id="edit-message" role="status"></div>

            <button id="save-edit-button"
                class="gold-button"
                type="submit">

                💾 Änderungen speichern

            </button>

        </form>

    `;

    document.body.append(dialog);

    $("edit-date").min = CONFIG.EVENT_START;
    $("edit-date").max = CONFIG.EVENT_END;

    $("close-edit-dialog").addEventListener(
        "click", () => dialog.close()
    );

    $("edit-memory-form").addEventListener(
        "submit", saveMemoryChanges
    );

}

// ==========================================
// ERINNERUNG ZUM BEARBEITEN ÖFFNEN
// ==========================================

function openEditDialog(memoryId) {

    if (!isAdmin) return;

    const memory = memories.find(
        item => item.id === memoryId
    );

    if (!memory) return;

    $("edit-memory-id").value = memory.id;
    $("edit-player").value = memory.player_name || "";
    $("edit-title").value = memory.title || "";
    $("edit-date").value = memory.memory_date || "";
    $("edit-location").value = memory.location || "";
    $("edit-characters").value = memory.characters || "";
    $("edit-description").value = memory.description || "";
    $("edit-special").value = memory.special_moment || "";
    $("edit-quote").value = memory.quote || "";

    $("edit-message").textContent = "";

    $("edit-memory-dialog").showModal();

}

// ==========================================
// ÄNDERUNGEN SPEICHERN
// ==========================================

async function saveMemoryChanges(event) {

    event.preventDefault();

    if (!isAdmin) return;

    const button = $("save-edit-button");
    const message = $("edit-message");

    const memoryId = $("edit-memory-id").value;

    const updates = {

        player_name: $("edit-player").value.trim(),

        title: $("edit-title").value.trim(),

        memory_date: $("edit-date").value,

        location: $("edit-location").value.trim(),

        characters: $("edit-characters").value.trim(),

        description: $("edit-description").value.trim(),

        special_moment: $("edit-special").value.trim(),

        quote: $("edit-quote").value.trim(),

        updated_at: new Date().toISOString()

    };

    if (!updates.title || !updates.player_name ||
        !updates.description) {

        message.style.color = "#ff9999";
        message.textContent = "Bitte fülle alle Pflichtfelder aus.";

        return;

    }

    button.disabled = true;
    button.textContent = "❄ Änderungen werden gespeichert ...";

    try {

        const { data, error } = await db
            .from("memories")
            .update(updates)
            .eq("id", memoryId)
            .select("id")
            .single();

        if (error) throw error;

        if (!data) {
            throw new Error("Keine Erinnerung aktualisiert.");
        }

        message.style.color = "#a4e8b0";

        message.textContent =
            "✨ Änderungen erfolgreich gespeichert!";

        await loadMemories();

        setTimeout(() => {

            $("edit-memory-dialog").close();

        }, 800);

    } catch (error) {

        console.error("Bearbeitungsfehler:", error);

        message.style.color = "#ff9999";

        message.textContent =
            "Fehler: " + error.message;

    } finally {

        button.disabled = false;

        button.textContent =
            "💾 Änderungen speichern";

    }

}

// ==========================================
// ERINNERUNG LÖSCHEN
// ==========================================

async function deleteMemory(memoryId, button) {

    if (!isAdmin) return;

    const memory = memories.find(
        item => item.id === memoryId
    );

    if (!memory) return;

    const confirmed = confirm(

        "Möchtest du diese Erinnerung wirklich löschen?\n\n" +

        memory.title +

        "\n\nAlle zugehörigen Fotos werden ebenfalls gelöscht." +

        "\nDiese Aktion kann nicht rückgängig gemacht werden."

    );

    if (!confirmed) return;

    button.disabled = true;

    button.textContent = "❄ Wird gelöscht ...";

    let databaseDeleted = false;

    try {

        const { data: images, error: readError } = await db
            .from("memory_images")
            .select("storage_path")
            .eq("memory_id", memoryId);

        if (readError) throw readError;

        const paths = (images || [])
            .map(image => image.storage_path)
            .filter(Boolean);

        const { error: imageError } = await db
            .from("memory_images")
            .delete()
            .eq("memory_id", memoryId);

        if (imageError) throw imageError;

        const { data, error: memoryError } = await db
            .from("memories")
            .delete()
            .eq("id", memoryId)
            .select("id")
            .single();

        if (memoryError) throw memoryError;

        if (!data) {
            throw new Error("Keine Erinnerung gelöscht.");
        }

        databaseDeleted = true;

        if (paths.length > 0) {

            const { error: storageError } = await db.storage
                .from(BUCKET)
                .remove(paths);

            if (storageError) throw storageError;

        }

        await loadMemories();

        alert("Die Erinnerung wurde gelöscht.");

    } catch (error) {

        console.error("Löschfehler:", error);

        alert(

            databaseDeleted

                ? "Die Erinnerung wurde gelöscht, aber beim Entfernen der Bilddateien ist ein Fehler aufgetreten."

                : "Der Löschvorgang konnte nicht vollständig abgeschlossen werden:\n" + error.message

        );

        await loadMemories();

    } finally {

        button.disabled = false;

        button.textContent = "🗑️ Löschen";

    }

}
