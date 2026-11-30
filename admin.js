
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

// ==========================================
// FOTO-VERWALTUNG
// ==========================================

let photoBusy = false;

document.addEventListener("DOMContentLoaded", () => {

    const section = document.createElement("section");

    section.id = "admin-photo-section";

    section.innerHTML = `
        <h3>📸 Fotografien verwalten</h3>

        <p id="admin-photo-count"></p>

        <div id="admin-photo-list"></div>

        <div class="admin-photo-upload">

            <label for="admin-new-photos">
                Neue Fotografien hinzufügen
            </label>

            <input id="admin-new-photos"
                type="file"
                accept="image/jpeg,image/png,image/webp,image/gif"
                multiple>

            <small>
                Maximal 5 Fotografien · 5 MB pro Bild
            </small>

            <button id="admin-upload-photos"
                type="button"
                class="gold-button">

                ＋ Fotografien hochladen

            </button>

        </div>

        <p id="admin-photo-message" role="status"></p>

        <small>
            Fotoänderungen werden direkt gespeichert.
        </small>
    `;

    $("edit-message").before(section);

    $("admin-upload-photos").addEventListener(
        "click", uploadAdminPhotos
    );

    const observer = new MutationObserver(() => {

        if ($("edit-memory-dialog").open) {

            $("admin-new-photos").value = "";
            showPhotoMessage("");
            renderAdminPhotos();

        }

    });

    observer.observe($("edit-memory-dialog"), {
        attributes: true,
        attributeFilter: ["open"]
    });

    db.auth.onAuthStateChange(() => {

        if (!isAdmin && $("edit-memory-dialog").open) {

            $("edit-memory-dialog").close();

        }

    });

});

// ==========================================
// FOTO-HILFSFUNKTIONEN
// ==========================================

function getEditedMemory() {

    return memories.find(memory =>
        memory.id === $("edit-memory-id").value
    );

}

function getEditedPhotos() {

    return [...(getEditedMemory()?.memory_images || [])]
        .sort((a, b) => a.sort_order - b.sort_order);

}

function showPhotoMessage(message, type = "info") {

    const element = $("admin-photo-message");

    element.textContent = message;

    element.style.color =
        type === "error" ? "#ff9999" :
        type === "success" ? "#a4e8b0" :
        "#e5ca91";

}

function setPhotoBusy(value) {

    photoBusy = value;

    $("admin-photo-section")
        .querySelectorAll("button, input")
        .forEach(element => {
            element.disabled = value;
        });

    $("save-edit-button").disabled = value;

    if (!value) renderAdminPhotos();

}

async function refreshAdminPhotos() {

    await loadMemories();

    renderAdminPhotos();

}

// ==========================================
// FOTOGRAFIEN ANZEIGEN
// ==========================================

function renderAdminPhotos() {

    const list = $("admin-photo-list");

    const photos = getEditedPhotos();

    $("admin-photo-count").textContent =
        `${photos.length} von 5 Fotografien · ` +
        `${Math.max(0, 5 - photos.length)} freie Plätze`;

    list.innerHTML = photos.map((photo, index) => `

        <div class="admin-photo-card">

            <div class="admin-photo-number">
                Fotografie ${index + 1}
            </div>

            ${photo.url ? `
                <img
                    src="${escapeHtml(photo.url)}"
                    alt="${escapeHtml(photo.caption || "Fotografie")}">
            ` : "<p>Bildvorschau nicht verfügbar.</p>"}

            <label>Bildbeschreibung</label>

            <input
                id="admin-caption-${escapeHtml(photo.id)}"
                type="text"
                maxlength="200"
                value="${escapeHtml(photo.caption || "")}"
                placeholder="Bildbeschreibung (optional)">

            <button
                type="button"
                class="admin-edit-button"
                data-save-caption="${escapeHtml(photo.id)}">

                💾 Beschreibung speichern

            </button>

            <div class="admin-photo-actions">

                <button
                    type="button"
                    class="admin-edit-button"
                    data-move-up="${index}"
                    ${index === 0 ? "disabled" : ""}>

                    ↑ Nach oben

                </button>

                <button
                    type="button"
                    class="admin-edit-button"
                    data-move-down="${index}"
                    ${index === photos.length - 1
                        ? "disabled" : ""}>

                    ↓ Nach unten

                </button>

                <button
                    type="button"
                    class="admin-delete-button"
                    data-delete-photo="${escapeHtml(photo.id)}"
                    ${photos.length <= 1 ? "disabled" : ""}>

                    🗑️ Entfernen

                </button>

            </div>

        </div>

    `).join("");

    list.querySelectorAll("[data-save-caption]")
        .forEach(button => {

            button.addEventListener("click", () => {
                savePhotoCaption(button.dataset.saveCaption);
            });

        });

    list.querySelectorAll("[data-delete-photo]")
        .forEach(button => {

            button.addEventListener("click", () => {
                deleteAdminPhoto(button.dataset.deletePhoto);
            });

        });

    list.querySelectorAll("[data-move-up]")
        .forEach(button => {

            button.addEventListener("click", () => {
                moveAdminPhoto(
                    Number(button.dataset.moveUp), -1
                );
            });

        });

    list.querySelectorAll("[data-move-down]")
        .forEach(button => {

            button.addEventListener("click", () => {
                moveAdminPhoto(
                    Number(button.dataset.moveDown), 1
                );
            });

        });

    $("admin-new-photos").disabled =
        photoBusy || photos.length >= 5;

    $("admin-upload-photos").disabled =
        photoBusy || photos.length >= 5;

    if (photoBusy) {

        list.querySelectorAll("button, input")
            .forEach(element => {
                element.disabled = true;
            });

    }

}

// ==========================================
// BILDBESCHREIBUNG SPEICHERN
// ==========================================

async function savePhotoCaption(photoId) {

    if (!isAdmin || photoBusy) return;

    const memory = getEditedMemory();

    if (!memory) return;

    const caption =
        $(`admin-caption-${photoId}`).value.trim();

    setPhotoBusy(true);

    try {

        const { data, error } = await db
            .from("memory_images")
            .update({ caption })
            .eq("id", photoId)
            .eq("memory_id", memory.id)
            .select("id")
            .single();

        if (error) throw error;

        if (!data) {
            throw new Error("Keine Fotografie aktualisiert.");
        }

        await refreshAdminPhotos();

        showPhotoMessage(
            "✨ Bildbeschreibung gespeichert.",
            "success"
        );

    } catch (error) {

        showPhotoMessage(error.message, "error");

    } finally {

        setPhotoBusy(false);

    }

}

// ==========================================
// FOTOGRAFIE ENTFERNEN
// ==========================================

async function deleteAdminPhoto(photoId) {

    if (!isAdmin || photoBusy) return;

    const memory = getEditedMemory();
    const photos = getEditedPhotos();

    if (!memory || photos.length <= 1) {

        showPhotoMessage(
            "Mindestens eine Fotografie muss erhalten bleiben.",
            "error"
        );

        return;

    }

    const photo = photos.find(item => item.id === photoId);

    if (!photo) return;

    if (!confirm(
        "Diese Fotografie wirklich dauerhaft entfernen?"
    )) return;

    setPhotoBusy(true);

    let entryDeleted = false;

    try {

        const { data, error } = await db
            .from("memory_images")
            .delete()
            .eq("id", photo.id)
            .eq("memory_id", memory.id)
            .select("id")
            .single();

        if (error) throw error;

        if (!data) {
            throw new Error("Keine Fotografie gelöscht.");
        }

        entryDeleted = true;

        const { error: storageError } = await db.storage
            .from(BUCKET)
            .remove([photo.storage_path]);

        if (storageError) throw storageError;

        await refreshAdminPhotos();

        showPhotoMessage(
            "✨ Fotografie wurde entfernt.",
            "success"
        );

    } catch (error) {

        await refreshAdminPhotos();

        showPhotoMessage(
            entryDeleted
                ? "Bildeintrag gelöscht, aber die Bilddatei konnte nicht vollständig entfernt werden."
                : error.message,
            "error"
        );

    } finally {

        setPhotoBusy(false);

    }

}

// ==========================================
// BILDERREIHENFOLGE ÄNDERN
// ==========================================

async function moveAdminPhoto(index, direction) {

    if (!isAdmin || photoBusy) return;

    const memory = getEditedMemory();
    const photos = getEditedPhotos();

    if (!memory) return;

    const target = index + direction;

    if (target < 0 || target >= photos.length) return;

    [photos[index], photos[target]] =
        [photos[target], photos[index]];

    setPhotoBusy(true);

    try {

        for (let i = 0; i < photos.length; i++) {

            const { error } = await db
                .from("memory_images")
                .update({ sort_order: i })
                .eq("id", photos[i].id)
                .eq("memory_id", memory.id)
                .select("id")
                .single();

            if (error) throw error;

        }

        await refreshAdminPhotos();

        showPhotoMessage(
            "✨ Bilderreihenfolge gespeichert.",
            "success"
        );

    } catch (error) {

        await refreshAdminPhotos();

        showPhotoMessage(
            "Reihenfolge konnte nicht vollständig gespeichert werden: "
                + error.message,
            "error"
        );

    } finally {

        setPhotoBusy(false);

    }

}

// ==========================================
// NEUE FOTOGRAFIEN HOCHLADEN
// ==========================================

async function uploadAdminPhotos() {

    if (!isAdmin || photoBusy) return;

    const memory = getEditedMemory();

    if (!memory) return;

    const files = Array.from(
        $("admin-new-photos").files
    );

    if (!files.length) {

        showPhotoMessage(
            "Bitte wähle mindestens ein Bild aus.",
            "error"
        );

        return;

    }

    const allowedTypes = {
        "image/jpeg": "jpg",
        "image/png": "png",
        "image/webp": "webp",
        "image/gif": "gif"
    };

    for (const file of files) {

        if (!allowedTypes[file.type]) {

            showPhotoMessage(
                "Nicht unterstütztes Bildformat.",
                "error"
            );

            return;

        }

        if (file.size > CONFIG.MAX_IMAGE_SIZE) {

            showPhotoMessage(
                "Ein Bild darf maximal 5 MB groß sein.",
                "error"
            );

            return;

        }

    }

    setPhotoBusy(true);

    let uploaded = 0;

    try {

        const { data: currentPhotos, error: readError } =
            await db
                .from("memory_images")
                .select("id, sort_order")
                .eq("memory_id", memory.id);

        if (readError) throw readError;

        if (currentPhotos.length + files.length > 5) {

            throw new Error(
                "Maximal fünf Fotografien sind erlaubt."
            );

        }

        let nextOrder = Math.max(
            -1,
            ...currentPhotos.map(photo =>
                photo.sort_order ?? 0
            )
        ) + 1;

        for (const file of files) {

            showPhotoMessage(
                `❄ Fotografie ${uploaded + 1} von ` +
                `${files.length} wird hochgeladen ...`
            );

            const extension = allowedTypes[file.type];

            const path =
                `${memory.id}/${crypto.randomUUID()}.${extension}`;

            const { error: uploadError } = await db.storage
                .from(BUCKET)
                .upload(path, file, {
                    contentType: file.type,
                    upsert: false
                });

            if (uploadError) throw uploadError;

            const { error: insertError } = await db
                .from("memory_images")
                .insert({
                    memory_id: memory.id,
                    storage_path: path,
                    caption: "",
                    sort_order: nextOrder
                });

            if (insertError) {

                const { error: cleanupError } =
                    await db.storage
                        .from(BUCKET)
                        .remove([path]);

                if (cleanupError) {

                    console.error(
                        "Bildbereinigung fehlgeschlagen:",
                        path,
                        cleanupError
                    );

                }

                throw insertError;

            }

            nextOrder++;
            uploaded++;

        }

        $("admin-new-photos").value = "";

        await refreshAdminPhotos();

        showPhotoMessage(
            `✨ ${uploaded} Fotografie(n) hinzugefügt.`,
            "success"
        );

    } catch (error) {

        $("admin-new-photos").value = "";

        await refreshAdminPhotos();

        showPhotoMessage(
            `${uploaded} Bild(er) hinzugefügt. Fehler: `
                + error.message,
            "error"
        );

    } finally {

        setPhotoBusy(false);

    }

}
