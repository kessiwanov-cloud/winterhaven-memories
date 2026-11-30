
 
// ==========================================
// ADMINISTRATION – WAREHOUSE 13
// ==========================================

const ADMIN_UID = "fb67be3c-c465-43b2-9071-df99df101183";

let isAdmin = false;

// ==========================================
// ADMIN-INITIALISIERUNG
// ==========================================

document.addEventListener("DOMContentLoaded", () => {

    setupAdmin();

});

// ==========================================
// ADMIN-LOGIN EINRICHTEN
// ==========================================

function setupAdmin() {

    $("admin-login-button").addEventListener("click", () => {

        showAdminMessage("");

        $("admin-dialog").showModal();

    });

    $("close-admin-dialog").addEventListener("click", () => {

        $("admin-dialog").close();

    });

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
                email: email,
                password: password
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
