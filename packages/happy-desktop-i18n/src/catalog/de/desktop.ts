import { select, translation } from "../../message.js";
import type en from "../en/desktop.js";

export default translation<"de", typeof en>()({
    agentBroken: {
        askingToStop: "Happy Agent wird zum Beenden aufgefordert…",
        stopping: "Happy Agent wird beendet…",
        starting: "Happy Agent wird gestartet…",
        reconnecting: "Verbindung wird wiederhergestellt…",
        restartFailed: "Neustart fehlgeschlagen. Kopiere die Details unten, um Hilfe zu bekommen.",
        restart: "Happy Agent neu starten",
        stopNow: "Jetzt beenden",
        reconnectWhenBack: "Happy verbindet sich wieder, sobald der lokale Agent zurück ist.",
        restartExternal: "Starte deinen externen Happy Agent neu, um dich wieder zu verbinden.",
        localNotRespondingTitle: "Der lokale Happy Agent antwortet nicht",
        brokenTitle: "Happy ist in einem fehlerhaften Zustand",
        diagnosticDetails: "Diagnosedetails",
        notResponding: "Der lokale Happy Agent antwortet nicht.",
    },
    agentSettings: {
        hostInvalid: "„{host}“ ist kein Hostname. Schreibe ihn wie example.com oder *.example.com.",
        hostsTooMany: "Es können höchstens {count} Hosts erlaubt werden.",
        nameNeeded: "Ein Name ist nötig.",
        textTooLong: "Der Text ist zu lang zum Speichern. Kürze ihn.",
        changedMeanwhile:
            "Jemand anderes hat das geändert, während du es bearbeitet hast. Dein Text ist noch da; erneutes Speichern ersetzt die andere Fassung.",
        notRenamed: "Der Name konnte nicht geändert werden. Versuche es noch einmal.",
    },
    agentUpdate: {
        cameBackLate:
            "Happy Agent ist nicht innerhalb einer Minute nach dem Beenden zurückgekommen.",
        cameBackOnVersion:
            "Happy Agent ist mit Version {version} zurückgekommen, nicht mit {target}.",
        unknownVersion: "unbekannt",
    },
    browser: {
        pageCrashed: "Diese Seite hat nicht mehr reagiert und wurde geschlossen.",
        noWorkspace: "Der Browser hat keinen Happy-Agent-Workspace.",
        updateForWorkspaceBrowser: "Aktualisiere Happy, um den Workspace-Browser zu nutzen.",
        proxyFailed: "Der Browser-Proxy von Happy Agent konnte nicht geöffnet werden.",
        updateForOwnProfile:
            "Aktualisiere Happy, um Links in deinem eigenen Browserprofil zu öffnen.",
        onlyLiveArtifactInline: "Nur ein Live-Artefakt kann inline angezeigt werden.",
        tabNetworkEnded:
            "Das Netzwerk dieses Tabs wurde beendet, und sein Agent nutzt jetzt ein anderes. Öffne einen neuen Tab, um weiterzumachen.",
        tabNetworkLost: "Das Netzwerk dieses Tabs wurde nicht wiedergefunden.",
    },
    cloud: {
        signInFailed: "Die Anmeldung hat nicht funktioniert.",
        createFailed: "Der Server konnte nicht erstellt werden.",
        replacementFailed:
            "Happy konnte die Anmeldung auf diesem Server nicht wechseln. Versuche es erneut.",
        accountChanged:
            "Deine Anmeldung bei Happy Cloud hat sich geändert. Öffne die Serverliste erneut.",
        stillSigningIn: "Happy meldet sich noch bei diesem Server an. Versuche es erneut.",
        signInEnded: "Deine Anmeldung bei diesem Server wurde beendet.",
        signInToOpen: "Melde dich bei Happy Cloud an, um diesen Server zu öffnen.",
        verifyFailed:
            "Happy konnte dein Konto nicht überprüfen. Öffne die Serverliste erneut, um die gespeicherte Anmeldung zu ersetzen.",
        nameTaken: "Dieser Name ist bereits vergeben.",
        waitlistNotReserved:
            "Der Beitritt zur Warteliste hat nicht geklappt, daher ist @{name} noch nicht reserviert. Versuche es erneut.",
        versionCantSignIn: "Diese Version von Happy kann sich nicht bei Happy Cloud anmelden.",
        signOutFailed:
            "Happy konnte sich nicht von dem hier gespeicherten Server abmelden. Versuche es erneut.",
        signInCancelled: "Die Anmeldung wurde abgebrochen.",
        notMember: "Dieses Happy-Cloud-Konto ist kein Mitglied dieses Servers.",
    },
    cloudJoin: {
        signInToJoin: "Melde dich an, um beizutreten.",
        couldNotAccept: "Happy Cloud konnte diese Einladung nicht annehmen.",
        invitationForEmail:
            "Diese Einladung gilt für {email}. Melde dich mit dieser E-Mail-Adresse an, um beizutreten.",
    },
    cloudSignInNotice: {
        noChiefOfStaff: "Auf dem Happy Agent dieses Computers läuft kein Chief of Staff.",
        cantListTeams: "Dieser Happy Agent kann keine Teams auflisten.",
        draftRefused: "{name} konnte den Entwurf nicht übernehmen.",
    },
    waitlist: {
        readyTitle: "Dein Happy-Cloud-Server @{name} ist bereit!",
        readyBody:
            "Du bist nicht mehr auf der Warteliste. Klicke, um die Einrichtung abzuschließen.",
    },
    debug: {
        debuggerFailed: "Die Debugger-Aktion ist fehlgeschlagen.",
        profilerFailed: "Die Profiler-Aktion ist fehlgeschlagen.",
    },
    gptLive: {
        wrongAgent: "Dieser Sprachanruf wirkt sich nur auf die Arbeit seines eigenen Agenten aus.",
        connectionClosed: "Diese Desktop-Verbindung ist nicht mehr offen.",
        needsDesktopApp:
            "Sprachanrufe brauchen die Happy-Desktop-App; dieses Fenster kann keine starten.",
        notOnCloud: "Sprachanrufe sind auf Happy-Cloud-Servern noch nicht verfügbar.",
        agentOffline:
            "Dieser Agent ist nicht verbunden. Anrufe mit ihm funktionieren wieder, sobald er wieder verbunden ist.",
        agentOfflineNamed:
            "{name} ist nicht verbunden. Anrufe mit diesem Agenten funktionieren wieder, sobald er wieder verbunden ist.",
    },
    mediaPreview: {
        fileFallbackName: "die Datei",
    },
    thisComputer: {
        linkBroke: "Die Verbindung dieses Computers zum Server ist abgebrochen.",
    },
    connection: {
        closed: "Diese Happy-Agent-Verbindung ist geschlossen.",
        conversationOpenFailed: "Happy konnte deinen Chat nicht öffnen.",
        noDailyUsageAgent: "Dieser Happy Agent erfasst keine tägliche Nutzung.",
        noDailyUsageServer: "Dieser Server erfasst keine tägliche Nutzung.",
        catalogFailed: "Happy konnte den Modellkatalog dieses Happy Agent nicht lesen.",
        notConnectedOrUpdating:
            "Happy ist gerade nicht mit diesem Happy Agent verbunden, oder er wird aktualisiert. Versuche es erneut, sobald die Verbindung wieder steht.",
        agentUnavailable: "Dieser Happy Agent ist nicht mehr verfügbar.",
        chiefOfStaffArchived: "{chief} ist archiviert.",
        unreadableAnswer:
            "Der Happy-Agent-Server hat eine Antwort gesendet, die der Client nicht lesen konnte.",
    },
    hostServices: {
        requestFailed: "Die Anfrage an den Desktop-Dienst ist fehlgeschlagen ({status}).",
        bridgesMissing: "Die Desktop-App hat ihre Bridges nicht gemeldet.",
        bridgesStopped: "Die Desktop-App meldet ihre Bridges nicht mehr.",
    },
    profile: {
        suggestedPhotoFailed: "Das vorgeschlagene Foto konnte nicht gelesen werden ({status}).",
        emptyProfile:
            "Happy Agent hat ein leeres Profil gespeichert. Gib einen Namen und eine E-Mail-Adresse ein und versuche es dann erneut.",
        nameSaveFailed:
            "Dein Name konnte nicht gespeichert werden. Prüfe deine Verbindung und versuche es erneut.",
        photoUploadFailed:
            "Dein Foto wurde nicht hochgeladen. Du kannst es später in den Einstellungen hinzufügen.",
        enterAuthorName: "Gib den Namen ein, unter dem deine Arbeit erscheinen soll.",
        enterGitEmail: "Gib die E-Mail-Adresse für Git-Commits ein.",
        nameBeforePhoto: "Speichere zuerst deinen Namen und füge dann ein Foto hinzu.",
        enterName: "Gib deinen Namen ein.",
    },
    providerClis: {
        couldNotDoThat: "Happy Agent konnte das nicht ausführen.",
    },
    directory: {
        notOnCloud: "Dieser Server ist nicht auf Happy Cloud.",
        signInNotKept:
            "Happy konnte die Anmeldung für diesen Server auf diesem Computer nicht speichern.",
        pictureFailed:
            "Das Serverbild konnte nicht festgelegt werden. Du kannst es später in den Einstellungen ändern.",
        connecting: "Verbindung mit diesem Happy Agent wird hergestellt.",
        disconnected: "Dieser Happy Agent ist getrennt.",
        starting: "Dieser Happy Agent startet.",
        reportedError: "Dieser Happy Agent hat einen Fehler gemeldet.",
        waitingReady: "Warten, bis dieser Happy Agent bereit ist.",
        thisMac: "Dieser Mac",
        signInToUse: "Melde dich bei diesem Server an, um ihn zu nutzen.",
        signInStarted: "Die Anmeldung bei diesem Server läuft bereits.",
        noConnection: "Dieser Server hat keine Verbindung.",
        signInStopped: "Die Anmeldung wurde gestoppt.",
        noConnectionYet: "Der Server hat noch keine Verbindung.",
        signInUnfinished: "Happy konnte die Anmeldung bei diesem Server nicht abschließen.",
        notMember: "Du bist kein Mitglied dieses Servers.",
        agentStarting: "Happy Agent startet.",
        notSetUp: "Happy Agent ist auf diesem Computer nicht eingerichtet.",
        localDisconnected: "Der lokale Happy Agent ist getrennt.",
        localConnecting: "Verbindung mit dem lokalen Happy Agent wird hergestellt.",
        cloudConnecting: "Verbindung mit Happy wird hergestellt.",
        cloudDisconnected: "Happy ist getrennt.",
        cloudStarting: "Happy startet.",
        cloudReportedError: "Happy hat einen Fehler gemeldet.",
        cloudWaitingReady: "Warten, bis Happy bereit ist.",
        cantStoreSignIn:
            "Dieser Computer kann deine Happy-Cloud-Anmeldung nicht sicher speichern, daher kann Happy deinen Platz auf der Warteliste nach dem Schließen nicht halten.",
        openFailed: "Happy konnte das Öffnen dieses Servers nicht abschließen.",
    },
    localSetup: {
        cantReachAgent: "Happy konnte Happy Agent nicht erreichen. Versuche es erneut.",
        accountAddFailed: "Happy konnte dieses Konto nicht hinzufügen. Versuche es erneut.",
        downloadFailed: "Happy konnte Happy Agent nicht herunterladen.",
        startFailed: "Happy konnte Happy Agent nicht starten.",
        setupStateReadFailed: "Happy konnte den Status der Ersteinrichtung nicht lesen.",
        downloadStateReadFailed: "Happy konnte den Downloadstatus von Happy Agent nicht lesen.",
        connectionStateReadFailed:
            "Happy konnte den Verbindungsstatus von Happy Agent nicht lesen.",
        restartAskFailed: "Happy konnte Happy Agent nicht zum Neustart auffordern.",
        agentChanged: "Der lokale Happy Agent hat sich geändert. Versuche es erneut.",
        firstConversationFailed: "Happy konnte deinen ersten Chat nicht öffnen.",
        timedOut: "Zeitüberschreitung nach {seconds} s",
        cantReachAgentShort: "Happy Agent nicht erreichbar",
        couldNotVerify: "Überprüfung fehlgeschlagen",
        providerConfigUnreadable:
            "Deine Anbieterkonfiguration konnte nicht gelesen werden: {error}",
        noModelsEnabled: "Keine Modelle aktiviert",
        signInLookupFailed: "Die Suche nach der Anmeldung ist fehlgeschlagen: {error}",
        signInUnreadable: "Die Anmeldung konnte nicht gelesen werden",
        signInStartFailed: "Happy konnte diese Anmeldung nicht starten.",
        notConnected:
            "Happy ist gerade nicht mit Happy Agent verbunden. Versuche es gleich noch einmal.",
        signInStopped: "Die Anmeldung wurde gestoppt.",
        updateFailed: "Happy konnte Happy Agent nicht aktualisieren.",
        setupStartFailed: "Happy konnte die Einrichtung von Happy Agent nicht starten.",
        continueFailed: "Happy konnte die Einrichtung nicht fortsetzen.",
        installStartFailed: "Happy konnte diese Installation nicht starten.",
        stopFailed: "Happy konnte das nicht stoppen.",
        setupTokenUnsupported:
            "Diese Version von Happy Agent kann noch kein Setup-Token annehmen. Aktualisiere Happy Agent und versuche es dann erneut.",
        sandboxSetupFailed: "Happy konnte die Sandbox-Einrichtung nicht starten.",
        sandboxSkipFailed: "Happy konnte die Sandbox-Einrichtung nicht überspringen.",
        daemonUnreachable: "Happy konnte deinen Happy-Agent-Daemon nicht erreichen.",
        testRequestFailed: "Die Testanfrage ist fehlgeschlagen",
        testRequestImpossible: "Happy Agent konnte darüber keine Testanfrage ausführen",
        openAiCompatible: "OpenAI-kompatibel",
    },
    connectionMenu: {
        completionAlways: "Immer",
        completionFocused: "Wenn im Fokus",
        completionNever: "Nie",
        completionSound: "Ton bei Abschluss",
        clearNotifications: "Alle Benachrichtigungen löschen",
    },
    window: {
        updateCheckFailed: "Die Suche nach Updates ist fehlgeschlagen.",
        startingHere: "Happy wird auf diesem Computer gestartet…",
        addHappy: "Happy hinzufügen",
        happyStoppedWorking: "Happy funktioniert nicht mehr",
        readingSettings: "Desktop-Einstellungen werden gelesen…",
        chiefOfStaffUnavailable: "{chief} ist noch nicht verfügbar. Versuche es erneut.",
        conversationUnavailable: "Der Chat von {name} ist noch nicht verfügbar.",
    },
    protocol: {
        updating: "Happy Agent wird aktualisiert…",
        updateTo: "Auf {version} aktualisieren",
        updateToLatest: "Auf neueste Version aktualisieren",
        external:
            "Dieser Daemon stammt aus einer externen Entwicklungsumgebung; aktualisiere ihn dort und verbinde dich erneut.",
        checkFailed: "Happy konnte nicht nach einem Update suchen: {error}",
        installVerified:
            "Installiere das verifizierte Update, um dich mit dem aktuellen Protokoll wieder zu verbinden.",
        checking: "Happy sucht automatisch nach einem kompatiblen Update.",
        title: "Happy Agent ist veraltet",
    },
    localOff: {
        setUp: "Diesen Computer einrichten",
        copy: "Richte Happy Agent ein, damit Agenten mit den Dateien und Tools dieses Computers arbeiten. Happy Cloud funktioniert auch ohne.",
        connectCloud: "Mit Happy Cloud verbinden",
        title: "Happy Agent läuft hier nicht",
    },
    cloudWeb: {
        signInToSee: "Melde dich an, um es hier zu sehen.",
        openOrSignIn: "Öffne es in der Happy-App oder melde dich an, um es hier zu sehen.",
        openInApp: "Öffne es in der Happy-App.",
        sharedWithYou: select("kind", {
            space: "Jemand hat einen Space mit dir geteilt",
            folder: "Jemand hat einen Ordner mit dir geteilt",
            agent: "Jemand hat einen Agenten mit dir geteilt",
            artifact: "Jemand hat ein Artefakt mit dir geteilt",
            workspace: "Jemand hat einen Workspace mit dir geteilt",
            project: "Jemand hat ein Projekt mit dir geteilt",
            quest: "Jemand hat eine Quest mit dir geteilt",
            service: "Jemand hat einen Dienst mit dir geteilt",
            surface: "Jemand hat etwas mit dir geteilt",
            vault: "Jemand hat einen Tresor mit dir geteilt",
            computer: "Jemand hat einen Computer mit dir geteilt",
            repository: "Jemand hat ein Repository mit dir geteilt",
            user: "Jemand hat ein Profil mit dir geteilt",
            channel: "Jemand hat einen Kanal mit dir geteilt",
            file: "Jemand hat eine Datei mit dir geteilt",
            settings: "Jemand hat eine Einstellungsseite mit dir geteilt",
            message: "Jemand hat eine Nachricht mit dir geteilt",
        }),
        inviteInvalid: "Diese Einladung ist ungültig",
        inviteExpired: "Diese Einladung ist abgelaufen",
        inviteRevoked: "Diese Einladung wurde widerrufen",
        inviteExhausted: "Diese Einladung ist aufgebraucht",
        inviteAccepted: "Diese Einladung wurde bereits angenommen",
        askForNew: "Bitte die Person, die sie geschickt hat, um eine neue.",
        invited: "Du bist eingeladen",
        joinNamed: "{name} beitreten",
        openingNow: "Wird jetzt geöffnet…",
        expires: "Läuft am {date} ab.",
        openToJoin: "Öffne sie in der Happy-App, um beizutreten.",
        signedInJoin: "Du bist angemeldet. Tritt bei, um mit deinem Team zu arbeiten.",
        signInToJoin: "Melde dich mit deinem Happy-Konto an, um beizutreten.",
    },
    webLink: {
        noun: select("kind", {
            space: "ein Space",
            folder: "ein Ordner",
            agent: "ein Agent",
            artifact: "ein Artefakt",
            workspace: "ein Workspace",
            project: "ein Projekt",
            quest: "eine Quest",
            service: "ein Dienst",
            surface: "eine Seite",
            vault: "ein Tresor",
            user: "ein Profil",
            channel: "ein Kanal",
            computer: "ein Computer",
            repository: "ein Repository",
            file: "eine Datei",
            settings: "eine Einstellungsseite",
            message: "eine Nachricht",
        }),
    },
    network: {
        offlineTitle: "Du bist offline",
        offlineRetrying:
            "Du bist offline. Happy verbindet sich wieder, sobald deine Verbindung zurück ist.",
        offlineOnce: "Du bist offline. Verbinde dich mit dem Internet und versuche es erneut.",
        noInternetTitle: "Keine Internetverbindung",
        noInternetRetrying:
            "Dein Netzwerk ist nicht mit dem Internet verbunden. Wenn dein WLAN eine Anmeldung braucht, melde dich an, dann verbindet sich Happy wieder.",
        noInternetOnce:
            "Dein Netzwerk ist nicht mit dem Internet verbunden. Wenn dein WLAN eine Anmeldung braucht, melde dich an und versuche es erneut.",
        blockedTitle: "Dein Netzwerk blockiert Happy",
        blocked:
            "Dein Netzwerk blockiert {target}. Versuche es mit einem anderen Netzwerk oder schalte dein VPN oder deinen Proxy aus.",
        cantConnectTitle: "Keine Verbindung zu {target}",
        cantConnectRetrying:
            "Happy konnte keine Verbindung zu {target} herstellen. Prüfe deine Internetverbindung. Happy versucht es weiter.",
        cantConnectOnce:
            "Happy konnte keine Verbindung zu {target} herstellen. Prüfe deine Internetverbindung und versuche es erneut.",
    },
    handbook: {
        versionWithoutText: "Der Server hat eine Handbuchversion ohne Text geliefert.",
        folderExists: "Hier gibt es bereits einen Ordner namens „{name}“.",
        folderExistsUnnamed: "Hier gibt es bereits einen Ordner mit diesem Namen.",
        folderNameSlash: "Ein Ordnername darf kein „/“ enthalten.",
        folderDepth:
            "Ordner lassen sich höchstens {depth} Ebenen tief verschachteln, und ein Ordner kann nicht in sich selbst verschoben werden.",
        folderGone: "Dieser Ordner existiert nicht mehr.",
        privateSecurity:
            "Eine private Seite kann kein Sicherheitsdokument sein, und ein Sicherheitsdokument kann nicht in deinen privaten Ordner verschoben werden.",
        securityRemoveNeeds:
            "Zum Entfernen eines Sicherheitsdokuments brauchst du die Berechtigung, Sicherheitsdokumente zu ändern.",
        securityToggleNeeds:
            "Um eine Seite zum Sicherheitsdokument zu machen oder das wieder aufzuheben, brauchst du die Berechtigung, Sicherheitsdokumente zu ändern.",
        crossesPrivacy:
            "Private Seiten bleiben privat: Zwischen deinem privaten Ordner und dem Team-Handbuch wird nichts verschoben.",
        privateRoot: "Dein privater Ordner kann nicht umbenannt, verschoben oder gelöscht werden.",
        kilobytes: "{size} KB",
        alwaysBudget:
            "Einträge, die immer im Kontext sind, würden {size} belegen, mehr als die {limit}, die jeder Agent bekommt. Schalte zuerst bei einem Eintrag „Immer im Kontext“ aus.",
        alwaysBudgetUnknown:
            "Einträge, die immer im Kontext sind, würden mehr als die {limit} belegen, die jeder Agent bekommt. Schalte zuerst bei einem Eintrag „Immer im Kontext“ aus.",
        securityBudget:
            "Sicherheitsdokumente würden {size} belegen, mehr als die {limit}, die der Auto-Prüfer liest. Kürze eines oder schalte zuerst bei einem davon „Sicherheitsdokument“ aus.",
        securityBudgetUnknown:
            "Sicherheitsdokumente würden mehr als die {limit} belegen, die der Auto-Prüfer liest. Kürze eines oder schalte zuerst bei einem davon „Sicherheitsdokument“ aus.",
        closed: "Das Handbuch ist geschlossen.",
        cantAdd: "Du kannst dem Handbuch nichts hinzufügen.",
        cantChange: "Du kannst das Handbuch nicht ändern.",
        cantRemove: "Du kannst keine Seiten aus dem Handbuch entfernen.",
    },
    composer: {
        quoteWaitSent: "Warte, bis diese Nachricht gesendet ist",
        quoteVoiceDraft: "Ein Sprachentwurf wird ohne Zitate gesendet",
        quoteMax: "Eine Nachricht kann höchstens {count} Zitate enthalten",
    },
    cloudInvite: {
        invalidLink:
            "Dieser Einladungslink ist ungültig. Prüfe den Link oder bitte um eine neue Einladung.",
        signedOut:
            "Deine Happy-Cloud-Anmeldung wurde beendet. Melde dich bei Happy Cloud an und versuche es dann erneut.",
        notListed: "Happy Cloud führt {server} für dieses Konto nicht.",
    },
    space: {
        fileLoadFailed: "{path} konnte aus diesem Space nicht geladen werden.",
        fileIncomplete: "Die Datei {path} ist unvollständig.",
        memoryPermissionNotSaved:
            "Der Server hat die Berechtigung für das Gedächtnis nicht gespeichert.",
        invalidSpace: "Der Server hat einen ungültigen Space zurückgegeben.",
    },
    artifactLabels: {
        outsideChat: "Außerhalb eines Chats",
        aBot: "Ein Bot",
        aTask: "Eine Aufgabe",
        aProject: "Ein Projekt",
        aWorkspace: "Ein Workspace",
        projectWorkspace: "{project} / Workspace",
        aConversation: "Ein Chat",
        elsewhere: "Anderswo",
        anAgent: "Ein Agent",
        you: "Du",
        aPerson: "Eine Person",
        someone: "Jemand",
        markdown: "Markdown",
        webPage: "Webseite",
        image: "Bild",
        imageSeries: "Bildserie",
        video: "Video",
        model: "3D-Modell",
        file: "Datei",
        document: "Dokument",
        todoList: "To-do-Liste",
        calendar: "Kalender",
        genUi: "Gen UI",
        artifact: "Artefakt",
    },
    artifact: {
        fileUnreadable: "Die Artefaktdatei konnte nicht gelesen werden.",
        changedWhileDeciding:
            "Dieses Artefakt hat sich geändert, während du überlegt hast. Sieh dir die neueste Version an und lösche es dann erneut.",
        renameConflict: "Jemand hat es inzwischen geändert. Benenne es erneut um.",
    },
    general: {
        answerUnreadable: "Die Antwort des Servers konnte nicht gelesen werden.",
        agentNoLongerConnected: "Dieser Happy Agent ist nicht mehr verbunden.",
        notAvailableHere: "Hier nicht verfügbar.",
        networkFailed:
            "Happy konnte keine Verbindung herstellen. Prüfe deine Internetverbindung und versuche es erneut.",
        openAiCompatible: "OpenAI-kompatibel",
    },
    form: {
        checkMarked: "Prüfe die markierten Antworten.",
        noLongerAnswerable: "Dieses Formular kann nicht mehr beantwortet werden.",
    },
    mobileSetup: {
        readFailed: "Happy konnte die Einrichtung von Happy Mobile nicht lesen.",
        pairingSaved:
            "Deine Kopplung ist gespeichert. Die Fernsteuerung geht weiter, sobald dieser Computer online ist.",
        localAgentUnreachable:
            "Happy erreicht den lokalen Happy Agent nicht. Verbinde dich erneut und versuche es noch einmal.",
    },
    video: {
        megabytes: "{size} MB",
        tooLarge:
            "Dieses Video ist größer als {limit} und konnte nicht ausreichend verkleinert werden.",
        openTimeout: "Das Öffnen des Videos hat zu lange gedauert.",
        stalled: "Das Video kommt nicht mehr voran.",
        compressTimeout: "Das Verkleinern des Videos hat zu lange gedauert.",
    },
    calls: {
        noSession: "Der Server hat ohne Sitzung geantwortet.",
        closed: "Anrufe sind hier deaktiviert.",
        turnedOff: "Sprachanrufe sind auf diesem Server ausgeschaltet.",
        noCall: "Der Server hat ohne Anruf geantwortet.",
        callGone: "Diesen Anruf gibt es nicht mehr.",
        noRecording: "Der Server hat die Aufnahme nicht zurückgegeben.",
        ended: "Dieser Anruf ist beendet.",
        notInCall: "Du bist nicht mehr in diesem Anruf.",
        unavailable: "Dieser Server bietet keine Anrufe an.",
        archived: "Dieser Kanal ist archiviert und kann daher keine Anrufe haben.",
    },
    cloudChat: {
        noAnotherServer: "Der Chat dieses Servers kann keinen weiteren Server erstellen.",
        unreachable: "Happy Cloud ist gerade nicht erreichbar.",
        themeSystem: "System",
        themeLight: "Hell",
        themeDark: "Dunkel",
        sendFailed: "Happy konnte das nicht an den Chat senden.",
        readFailed: "Der Chat konnte nicht gelesen werden.",
        answerNotSent: "Deine Antwort wurde nicht gesendet.",
        questionClosed: "Diese Frage ist nicht mehr offen.",
        answerRefused: "Diese Antwort nimmt dieser Chat nicht an.",
        answerTooLong:
            "Das ist mehr, als dieser Chat annimmt. Versuche es mit einer kürzeren Antwort.",
        completeFailed: "Der Chat konnte nicht abgeschlossen werden.",
        notReady: "Der Chat ist noch nicht bereit zum Abschließen.",
        themePicked: "Design „{theme}“ gewählt",
    },
    voice: {
        needsSignIn:
            "Für dieses Sprachkonto ist eine neue Anmeldung nötig. Melde dich in Happy Agent an und starte dann einen neuen Anruf.",
        apiKeyRejected:
            "OpenAI hat den API-Schlüssel dieses Kontos nicht akzeptiert. Aktualisiere den Schlüssel in Happy Agent und starte dann einen neuen Anruf.",
        forbidden:
            "Dieses Konto darf den Sprachmodus nicht nutzen. Wähle unter Einstellungen › Sprachmodus ein anderes Konto.",
        planUnsupported:
            "Der Tarif dieses Kontos enthält keinen Sprachmodus. Wähle unter Einstellungen › Sprachmodus ein anderes Konto.",
        usageExhausted:
            "Dieses Konto hat sein Kontingent für den Sprachmodus aufgebraucht. Versuche es später erneut oder wähle unter Einstellungen › Sprachmodus ein anderes Konto.",
        setupTimeout:
            "Die Einrichtung des Sprachmodus hat zu lange gedauert. Starte einen neuen Anruf, um es erneut zu versuchen.",
        readinessTimeout:
            "Der Sprachmodus war nicht rechtzeitig bereit. Starte einen neuen Anruf, um es erneut zu versuchen.",
        connectionLost:
            "Die Sprachverbindung ist abgebrochen. Starte einen neuen Anruf, um dich wieder zu verbinden.",
        controlLost:
            "Happy Agent hat den Kontakt zu diesem Fenster verloren. Starte einen neuen Anruf, um dich wieder zu verbinden.",
        agentRestarted:
            "Happy Agent wurde neu gestartet, dadurch wurde der Anruf beendet. Starte einen neuen Anruf, sobald er wieder da ist.",
        connectAgent: "Verbinde dich mit Happy Agent, um GPT-Live zu nutzen.",
        agentNotReady: "Happy Agent ist nicht bereit für einen Sprachanruf.",
        noDesktopControl: "Dieser Happy Agent unterstützt keine Desktop-Steuerung über GPT-Live.",
        apiKeyAccount: "{name} · OpenAI-API-Schlüssel",
        subscriptionAccount: "{name} · Codex-Abo",
        configureProvider:
            "Richte ein aktiviertes Codex-Abo oder einen OpenAI-API-Anbieter ein, um GPT-Live zu nutzen.",
        availabilityFailed: "Die Verfügbarkeit von GPT-Live konnte nicht geprüft werden.",
        micReleaseTimeout: "Das Mikrofon konnte nicht rechtzeitig freigegeben werden.",
        micRevokeFailed: "Die vorherige Mikrofonberechtigung konnte nicht widerrufen werden.",
        micReleaseFailed: "Das Mikrofon konnte nicht freigegeben werden.",
        callFailed:
            "Der Sprachanruf ist fehlgeschlagen. Starte einen neuen Anruf, um dich wieder zu verbinden.",
        agentEndedWhileStopping:
            "Happy Agent hat den Anruf beim Beenden abgebrochen. Starte einen neuen Anruf, sobald er wieder da ist.",
        closeUnreachable:
            "Der Befehl zum Beenden der Sprachverbindung hat Happy Agent nicht erreicht.",
        closeUnconfirmed:
            "Die Sprachverbindung wurde beendet, bevor ihr Schließen bestätigt werden konnte.",
        closeMismatch:
            "Die Antwort zum Schließen der Sprachverbindung passte nicht zu diesem Fenster.",
        controlNotReady: "Die Sprachsteuerung ist nicht bereit.",
        contextContract:
            "Der Desktop-Kontext für den Sprachmodus passte nicht zum Steuerungsprotokoll.",
        contextTooLarge:
            "Der Desktop-Kontext für den Sprachmodus hat seine Größenbegrenzung überschritten.",
        controlDisconnected:
            "Die Sprachsteuerung wurde getrennt. Starte einen neuen Anruf, um dich wieder zu verbinden.",
        invalidControlMessage:
            "Happy Agent hat eine ungültige Nachricht der Sprachsteuerung gesendet.",
        controlEarlyData: "Die Sprachsteuerung hat vor dem Öffnen Daten gesendet.",
        controlMismatch: "Die Sprachsteuerung passte nicht zu diesem Anruf und Fenster.",
        contextStartFailed: "Der Desktop-Kontext für den Sprachmodus konnte nicht starten.",
        handshakeRepeated: "Die Sprachsteuerung hat ihren ersten Handshake wiederholt.",
        readinessLost:
            "Der Sprachmodus hat die Bereitschaft des Anbieters verloren. Starte einen neuen Anruf, um dich wieder zu verbinden.",
        transcriptTiming: "Das Timing des Sprachtranskripts war ungültig.",
        actionTooEarly:
            "Der Sprachmodus hat eine Desktop-Aktion angefordert, bevor der Anbieter bereit war.",
        actionUnhandled: "Die angeforderte Sprachaktion konnte nicht ausgeführt werden.",
        connectTimeout:
            "Zeitüberschreitung bei der Sprachverbindung. Starte einen neuen Anruf, um es erneut zu versuchen.",
        accountUnavailable:
            "Das ausgewählte Sprachkonto ist nicht verfügbar. Wähle ein aktiviertes Konto.",
        agentDisconnected: "Happy Agent wurde getrennt, bevor der Sprachanruf begann.",
        micDenied: "Der Zugriff auf das Mikrofon wurde verweigert.",
        mediaFailed: "Die Medienverbindung für den Anruf konnte nicht hergestellt werden.",
        contextDoesNotFit:
            "Der Desktop-Kontext für den Sprachmodus passte nicht in die Verbindungsanfrage.",
        responseMismatch:
            "Die Antwort der Sprachverbindung passte nicht zu diesem Anruf und Konto.",
        unsupportedAddress:
            "Happy Agent hat eine nicht unterstützte Adresse für die Sprachsteuerung angegeben.",
        startFailed: "Der Sprachanruf konnte nicht gestartet werden.",
        ended: "Der Sprachanruf wurde beendet.",
        notAvailable: "Der Sprachmodus ist für diesen Agenten nicht verfügbar.",
        chooseAccount:
            "Wähle in den Einstellungen für den Sprachmodus ein Sprachkonto für diesen Agenten.",
        configureProviderOnAgent:
            "Richte für diesen Agenten ein aktiviertes Codex-Abo oder einen OpenAI-API-Anbieter ein, um den Sprachmodus zu nutzen.",
        connectFailed: "Der Sprachanruf konnte keine Verbindung herstellen.",
        buildUnsupported: "Dieser Desktop-Build unterstützt keine GPT-Live-Anrufe.",
        availabilityCheckFailed:
            "Die Verfügbarkeit des Sprachmodus konnte nicht geprüft werden. Prüfe die Verbindung dieses Agenten.",
        previousNotClosed:
            "Es konnte nicht bestätigt werden, dass der vorherige Sprachanruf beendet ist.",
    },
    task: {
        cloudNoProjects: "Happy Cloud hat keine Projekte oder Workspaces.",
        endedBeforeAcceptance:
            "Die Verbindung wurde beendet, bevor die Annahme der Nachricht bestätigt wurde.",
        agentNoAnswer: "Der Agent hat nicht rechtzeitig geantwortet.",
        archiveForbidden: select("verb", {
            archive:
                "Du kannst „{name}“ nicht archivieren. Das können nur die Person, der es gehört, und Personen mit Inhaberrechten.",
            unarchive:
                "Du kannst „{name}“ nicht wiederherstellen. Das können nur die Person, der es gehört, und Personen mit Inhaberrechten.",
        }),
        changedWhileLooking:
            "„{name}“ hat sich geändert, während du es angesehen hast. Versuche es erneut.",
        privateIsFinal: "„{name}“ bleibt dauerhaft privat, sobald es gestartet wurde.",
        privacyOwnerOnly: "Nur die Person, der „{name}“ gehört, kann die Sichtbarkeit ändern.",
        changedWhileRenaming:
            "„{name}“ hat sich geändert, während du es umbenannt hast. Versuche es erneut.",
        deleteNotPrivate: "Diese Aufgabe ist nicht privat und kann daher nicht gelöscht werden.",
        deleteNotPrivateNamed: "„{name}“ ist nicht privat und kann daher nicht gelöscht werden.",
        deleteOwnerOnly: "Nur die Person, der diese Aufgabe gehört, kann sie löschen.",
        deleteOwnerOnlyNamed: "Nur die Person, der „{name}“ gehört, kann es löschen.",
    },
    draft: {
        changed: "Der Entwurf hat sich geändert. Versuche es erneut.",
        saveFailed: "Der Entwurf konnte nicht gespeichert werden. Versuche es erneut.",
        chiefOfStaffSaving: "Der Entwurf für {chief} wird noch gespeichert. Versuche es erneut.",
        endedBeforeSave:
            "Die Verbindung wurde beendet, bevor das Speichern des Entwurfs bestätigt wurde.",
    },
    cloudMessages: {
        sessionChanged: "Die Cloud-Sitzung hat sich geändert.",
        stillConnecting: "Dein Cloud-Konto wird noch verbunden.",
        taskNotSaved:
            "Diese Aufgabe konnte auf diesem Gerät nicht gespeichert werden. Prüfe den verfügbaren Speicherplatz.",
        notConnected: "Die Cloud ist nicht verbunden.",
        uploadUnfinished: "Eine Datei ist noch nicht fertig hochgeladen.",
        removedElsewhere: "Nachricht in einem anderen Fenster entfernt.",
        discarded: "Nachricht verworfen.",
        cardChatNotStarted: "Der Server hat den Chat dieser Karte nicht wie angefordert gestartet.",
        stillConnectingShortly:
            "Dein Cloud-Konto wird noch verbunden. Versuche es gleich noch einmal.",
        messageNotSaved:
            "Diese Nachricht konnte auf diesem Gerät nicht gespeichert werden. Prüfe den verfügbaren Speicherplatz und versuche es erneut.",
        messageRefused:
            "Die Nachricht wurde nicht angenommen. Dein lokaler Entwurf bleibt erhalten.",
        acceptanceUnconfirmed:
            "Die Annahme der Nachricht konnte nicht bestätigt werden. Prüfe den Chat, bevor du es erneut versuchst.",
        taskNotSavedRetry:
            "Diese Aufgabe konnte auf diesem Gerät nicht gespeichert werden. Prüfe den verfügbaren Speicherplatz und versuche es erneut.",
    },
    activity: {
        subagent: "Subagent",
        retrying: "Versucht es erneut",
        waiting: "Wartet",
        thinking: "Denkt nach",
        preparingTools: "Tools werden vorbereitet",
        runningTools: "Tools laufen",
        working: "Arbeitet",
        idle: "Inaktiv",
    },
    compatibility: {
        outdated:
            "Happy Agent auf dieser Maschine hat Version {version}, aber dieser Build von Happy benötigt eine neuere Version.",
        outdatedMinimum:
            "Happy Agent auf dieser Maschine hat Version {version}, aber dieser Build von Happy benötigt mindestens Version {minimum}.",
        compatible: "Der Happy-Agent-Server ist kompatibel.",
        checking: "Die Kompatibilitätsprüfung des Happy-Agent-Servers läuft noch.",
    },
    calendar: {
        chooseDates: "Wähle ein Start- und ein Enddatum.",
        endsBeforeStart: "Das Ende liegt vor dem Beginn.",
        tooLong: "Ein Termin kann höchstens 366 Tage dauern.",
        seriesEndsBeforeStart: "Die Serie endet, bevor sie beginnt.",
        chooseWeekday: "Wähle mindestens einen Wochentag.",
        eventUntitled: "einen Termin ohne Titel",
        eventQuoted: "„{title}“",
        deletedFirst:
            "Jemand hat {event} zuvor gelöscht, daher wurde deine Änderung nicht gespeichert.",
        changedFirst:
            "Jemand hat {event} zuvor geändert, daher wurde deine Änderung nicht gespeichert. Jetzt wird die andere Version angezeigt.",
    },
    vault: {
        nameEmpty: "Gib einen Namen ein.",
        nameArtifactSuffix: "Ein Name darf nicht auf „.artifact“ enden.",
        nameReserved: "Dieser Name ist reserviert.",
        nameSlash: "Ein Name darf kein „/“ oder „\\“ enthalten.",
        nameControl: "Ein Name darf keine Steuerzeichen enthalten.",
        nameTooLong: "Dieser Name ist zu lang.",
        fileUnreadable: "Die Datei konnte nicht gelesen werden.",
        appVersionUnreadable: "Diese Version der App konnte nicht gelesen werden.",
        appFileUnreadable: "Die Datei der App konnte nicht gelesen werden.",
        rootName: "Tresor",
        accessLost:
            "Einige deiner Änderungen an diesem Tresor wurden nicht gespeichert. Sie bleiben hier, falls du wieder Zugriff bekommst.",
        versionGone: "Diese Version wird nicht mehr aufbewahrt.",
        skillsUnsupportedRevert:
            "Dieser Server kann einen Skills-Ordner noch nicht wieder in einen normalen Ordner umwandeln.",
        skillsUnsupported:
            "Dieser Server kann einen Ordner noch nicht in einen Skills-Ordner umwandeln.",
        nameUsedThat: "Dieser Name wird im Zielordner bereits verwendet.",
        nameUsedNamedThat: "„{name}“ wird im Zielordner bereits verwendet.",
        folderNotMade: "Der Ordner „{path}“ konnte nicht erstellt werden.",
        versionNumberGone: "Version {number} wird nicht mehr aufbewahrt.",
        nameUsedNamedThis: "„{name}“ wird in diesem Ordner bereits verwendet.",
    },
    systemMonitor: {
        unreachable:
            "Die Maschine war nicht erreichbar. Die Verbindung wird automatisch erneut versucht.",
    },
    vaultRetention: {
        maxVersions: "Behalte zwischen 1 und 10.000 Versionen.",
        maxAge: "Verwirf Versionen nach 1 bis 36.500 Tagen.",
        keepAll: "Behalte jede Version 0 bis 36.500 Tage lang.",
        thinningSteps: "Verwende höchstens 8 Ausdünnungsstufen.",
        stepAfter: "Lass jede Stufe nach 0 bis 36.500 Tagen beginnen.",
        stepEvery: "Behalte eine Version alle 1 bis 3.650 Tage.",
        stepOrder: "Jede Stufe muss später beginnen als die vorherige.",
        trash: "Behalte Objekte 1 bis 3.650 Tage lang im Papierkorb.",
    },
    surfaces: {
        noSharedSurfaces:
            "Dieser Happy Agent hat keine geteilten Dokumente, To-do-Listen oder Kalender.",
        cantCreate: select("kind", {
            system_monitor: "Dieser Happy Agent kann noch keine Systemmonitore erstellen.",
            vault: "Dieser Happy Agent kann noch keine Tresore erstellen.",
        }),
        noSharedChats: "Dieser Happy Agent kann noch keine geteilten Chats führen.",
        cantHaveChat: "Hierfür ist kein Chat möglich.",
        kindCantHaveChat: select("kind", {
            system_monitor: "Dieser Systemmonitor kann keinen Chat haben.",
            chat: "Dieser Chat kann keinen Chat haben.",
            vault: "Dieser Tresor kann keinen Chat haben.",
            artifact: "Dieses Artefakt kann keinen Chat haben.",
            bot: "Dieser Bot kann keinen Chat haben.",
            task: "Diese Aufgabe kann keinen Chat haben.",
        }),
        connectionClosed: "Diese Verbindung wurde geschlossen.",
        chatNotOpened: "Der Chat wurde nicht geöffnet.",
        kindNotMade: select("kind", {
            system_monitor: "Dieser Systemmonitor wurde nicht erstellt.",
            chat: "Dieser Chat wurde nicht erstellt.",
            vault: "Dieser Tresor wurde nicht erstellt.",
            artifact: "Dieses Artefakt wurde nicht erstellt.",
            bot: "Dieser Bot wurde nicht erstellt.",
            task: "Diese Aufgabe wurde nicht erstellt.",
        }),
    },
    theme: {
        system: "System",
        light: "Hell",
        dark: "Dunkel",
    },
    machinePlugins: {
        noSignIn: "Plug-ins auf dieser Maschine haben keine Anmeldung.",
        cantInstallVersion: "Diese Maschine kann diese Version nicht installieren.",
        noLongerOffered: "Dieses Plug-in wird nicht mehr angeboten.",
        noServerSwitch: "Die Plug-ins einer Maschine haben keinen serverweiten Schalter.",
        noLabel: "Die Plug-ins einer Maschine haben keine Bezeichnung.",
        noDefaultTools: "Die Plug-ins einer Maschine haben keine Standard-Tools.",
    },
    skills: {
        unreadable: "Seine SKILL.md kann nicht gelesen werden.",
        invalid: "Seine SKILL.md ist kein gültiger Skill.",
    },
    workspace: {
        cloudNoTerminals: "Happy Cloud hat keine Terminals.",
        fileNotChanged: "{path} gehört nicht mehr zu den Änderungen dieses Checkouts.",
        commandNoArguments: "/{command} akzeptiert keine Argumente.",
        commandGone: "/{command} ist nicht mehr verfügbar.",
        groupGone: "Diese Gruppe wird nicht mehr aufgeführt.",
        startFailed: "Der Chat konnte nicht gestartet werden.",
        alreadyBeingMade: select("kind", {
            task: "Die Aufgabe wird bereits erstellt.",
            bot: "Der Bot wird bereits erstellt.",
        }),
        firstMessageNeeded: "Schreib eine erste Nachricht, um eine Aufgabe zu erstellen.",
        noChiefOfStaff: "Chief of Staff ist auf diesem Happy Agent nicht verfügbar.",
        cannotChooseFolder: "Dieses Fenster kann keinen Ordner auswählen.",
        folderPickerFailed: "Die Ordnerauswahl konnte nicht geöffnet werden. Versuche es erneut.",
        githubRepoFormat: "Gib ein GitHub-Repository als owner/repository oder als GitHub-URL ein.",
        dockerImageEmpty: "Gib das Docker-Image an, in dem es laufen soll.",
        dockerImageSpaces: "Ein Docker-Image-Name darf keine Leerzeichen enthalten.",
    },
    slashCommands: {
        usage: "Token-Nutzung der Sitzung.",
        tasks: "Aufgabenliste der Sitzung anzeigen.",
        agents: "Delegierte Subagenten überwachen.",
        goal: "Ziel der Sitzung anzeigen.",
        ps: "Hintergrund-Terminals auflisten.",
        abort: "Aktuellen Lauf stoppen.",
    },
    attachments: {
        maxFiles: "Eine Nachricht kann höchstens {count} Dateien und Bilder enthalten.",
        changed: "Dieser Anhang hat sich geändert. Hänge ihn erneut an.",
        cloudChatOnly:
            "Dateien können nur in einem bereits bestehenden Happy-Cloud-Chat angehängt werden.",
        notAccepted: "Der Server hat die Datei nicht angenommen.",
        notSent: "Der Server hat die Datei nicht gesendet.",
        fileTooLarge: "{name} ist zu groß zum Anhängen. Dateien dürfen höchstens 500 MB groß sein.",
        photoTooLarge: "{name} ist zu groß zum Anhängen. Fotos dürfen höchstens 50 MB groß sein.",
    },
    pictures: {
        botPictureInvalid:
            "Das Bild muss ein PNG-, JPEG- oder WebP-Bild mit höchstens 8 MiB und 25 Megapixeln sein.",
    },
    pluginJobs: {
        ship: "Ausliefern",
        apps: "Mobile Apps",
        web: "Web und Browsing",
        growth: "Wachstum",
        githubSummary: "Code, Pull Requests, Issues und CI",
        githubNeeds: "GitHub-App oder Token",
        vercelSummary: "Deployments, Logs und Domains",
        accessToken: "Zugriffstoken",
        cloudflareSummary: "DNS, Workers und Pages",
        apiToken: "API-Token",
        kubernetesSummary: "Workloads, Logs und Events",
        serviceAccountToken: "Dienstkonto-Token",
        appStoreSummary: "Builds, TestFlight und Bewertungen",
        teamApiKey: "Team-API-Schlüssel",
        googlePlaySummary: "Releases, Store-Einträge und Bewertungen",
        serviceAccountKey: "Dienstkonto-Schlüssel",
        browserUseSummary: "Gehostete Browser-Aufgaben",
        apiKey: "API-Schlüssel",
        browserbaseSummary: "Browser-Sitzungen in der Cloud",
        revenuecatSummary: "Abos und Kennzahlen",
        firecrawlSummary: "Das Web scrapen und durchsuchen",
        grafanaSummary: "Dashboards und Warnungen",
        gitlabSummary: "Code, Merge Requests und CI",
        gitlabNeeds: "GitLab-Anmeldung",
        searchConsoleSummary: "Suchzugriffe und Indexierung",
        stripeSummary: "Zahlungen und Kundschaft",
        telegramSummary: "Ein Bot, dem dein Team schreiben kann",
        botToken: "Bot-Token",
        modelsSummary: "Modelle vieler KI-Labs",
        noSignIn: "Keine Anmeldung",
        mcpSummary: "Jeder MCP-Server, über seine Adresse",
        serverAddress: "Serveradresse",
    },
    cloudProviders: {
        myAccount: "Mein Konto",
        providerConnected: "{provider} verbunden",
        nameNotSaved: "{done}, aber der Name wurde nicht gespeichert",
        codeExpired: "Code abgelaufen",
        signInFailed: "Anmeldung fehlgeschlagen",
        signInRejected: "{provider} hat die Anmeldung nicht akzeptiert. Versuche es erneut.",
        alreadyAdded: "Bereits hinzugefügt",
        createFailed: "Der Anbieter konnte nicht erstellt werden",
        keyAdded: "API-Schlüssel hinzugefügt",
        keyAddFailed: "Der Schlüssel konnte nicht hinzugefügt werden",
        accessKeysAdded: "Zugriffsschlüssel hinzugefügt",
        accessKeysAddFailed: "Die Schlüssel konnten nicht hinzugefügt werden",
        claudeConnected: "Claude verbunden",
        tokenAddFailed: "Das Token konnte nicht hinzugefügt werden",
        notRemoved: "Nicht entfernt",
        notRenamed: "Nicht umbenannt",
        notReplaced: "Nicht ersetzt",
        partlyReplaced: "Teilweise ersetzt",
        connectionNotChanged: "Verbindung nicht geändert",
        modelsUnconfirmed: "Der Server hat die Modelle des Anbieters nicht bestätigt.",
        resetUnconfirmed: "Happy Cloud hat den Reset nicht bestätigt. Versuche es erneut.",
        createdUnnamed: "Happy Cloud hat nicht mitgeteilt, welcher Anbieter erstellt wurde.",
    },
    availability: {
        reportedError: "Dieser Happy Agent hat einen Fehler gemeldet.",
        showingLast: "Der zuletzt bestätigte Zustand wird angezeigt.",
        showingLastReconnecting:
            "Der zuletzt bestätigte Zustand wird angezeigt, während die Verbindung automatisch wiederhergestellt wird.",
        unavailable: "Dieser Happy Agent ist nicht verfügbar.",
        reconnectingAutomatically: "Verbindung wird automatisch wiederhergestellt.",
        notConnected: "Happy ist nicht mit diesem Happy Agent verbunden.",
        connecting: "Verbindung mit diesem Happy Agent wird hergestellt.",
        reconnecting: "Dieser Happy Agent verbindet sich erneut.",
        stillConnecting: "Dieser Happy Agent wird noch verbunden.",
        onlineVersion: "Happy Agent {version} ist online.",
        online: "Happy Agent ist online.",
        daemonError: "Der Happy-Agent-Daemon hat einen Fehler gemeldet.",
        waitingReachable: "Warten, bis dieser Happy Agent erreichbar ist.",
        connectingEllipsis: "Verbindung mit diesem Happy Agent wird hergestellt…",
        reconnectingShowingLast:
            "Verbindung mit diesem Happy Agent wird wiederhergestellt. Der zuletzt bestätigte Zustand wird angezeigt.",
        reconnectAttempt:
            "Happy ist nicht mit diesem Happy Agent verbunden. Verbindungsversuch {attempt} läuft automatisch.",
        notConnectedReconnecting:
            "Happy ist nicht mit diesem Happy Agent verbunden. Die Verbindung wird automatisch wiederhergestellt.",
    },
    availabilityCloud: {
        reportedError: "Happy hat einen Fehler gemeldet.",
        unavailable: "Happy ist nicht verfügbar.",
        notConnected: "Du bist nicht mit Happy verbunden.",
        connecting: "Verbindung mit Happy wird hergestellt.",
        reconnecting: "Verbindung mit Happy wird wiederhergestellt.",
        stillConnecting: "Happy wird noch verbunden.",
        waitingReachable: "Warten, bis Happy erreichbar ist.",
        connectingEllipsis: "Verbindung mit Happy wird hergestellt…",
        reconnectingShowingLast:
            "Verbindung mit Happy wird wiederhergestellt. Der zuletzt bestätigte Zustand wird angezeigt.",
        reconnectAttempt:
            "Du bist nicht mit Happy verbunden. Verbindungsversuch {attempt} läuft automatisch.",
        notConnectedReconnecting:
            "Du bist nicht mit Happy verbunden. Die Verbindung wird automatisch wiederhergestellt.",
    },
    inferenceDiscovery: {
        checkFailed: "Die Prüfung war nicht erfolgreich.",
        cloudCantUse: "Happy Cloud kann das noch nicht nutzen.",
        runForbidden:
            "Happy kann nur auf deinem eigenen Computer suchen, und deine Rolle muss dir erlauben, KI-Verbindungen hinzuzufügen.",
        runUnavailable:
            "Dieser Computer ist nicht verbunden, oder Happy kann dort noch nicht suchen.",
        runInterrupted: "Die Suche wurde unterbrochen.",
        runOffline: "Dieser Computer hat sich nicht rechtzeitig verbunden.",
        runRateLimited:
            "Happy hat auf diesem Computer zu oft gesucht. Versuche es in einer Minute erneut.",
        origin: select("origin", {
            shell_env: "Aus deiner Terminal-Konfiguration",
            happy_agent: "Aus Happy Agent",
            codex: "Aus Codex",
            claude_code: "Aus Claude Code",
            grok: "Aus Grok",
            aws: "Aus deinen AWS-Einstellungen",
        }),
        openAiKey: "OpenAI-API-Schlüssel",
        anthropicKey: "Anthropic-API-Schlüssel",
        grokKey: "Grok-API-Schlüssel",
        geminiKey: "Gemini-API-Schlüssel",
        providerKey: "API-Schlüssel für {provider}",
        subscription: "Abo",
        endsIn: "endet auf {last4}",
    },
    refusals: {
        groupUnread: "Happy liest noch die Workspaces dieses Happy Agent.",
        groupUnlisted: "Dieses Projekt oder dieser Workspace wird nicht mehr aufgeführt.",
        taskArchived:
            "Diese Aufgabe ist archiviert. Nur die Person, der sie gehört, oder Personen mit Inhaberrechten können sie zurückholen.",
        taskArchivedOpen: "Diese Aufgabe wurde archiviert. Öffne sie erneut, um sie zurückzuholen.",
        taskRestoring: "Diese Aufgabe wird zurückgeholt…",
        taskArchiving:
            "Wird archiviert… Diese Aufgabe kommt zurück, sobald die Archivierung abgeschlossen ist.",
        agentArchived: "Dieser Agent ist archiviert. Sein Chat bleibt hier zum Nachlesen.",
        botDisabled: "Die Richtlinien des Servers erlauben dir nicht mehr, diesen Bot zu nutzen.",
        surfaceChatOther: "Der Ordner eines geteilten Chats enthält nur den Verlauf dieses Chats.",
        worktreeCreating: "Dieser Workspace wird noch erstellt.",
        worktreeFailed: "Dieser Workspace konnte nicht erstellt werden.",
        worktreeRemoving: "Dieser Workspace wird entfernt.",
        worktreeRemoved: "Dieser Workspace wurde entfernt.",
        worktreeMissing: "Der Ordner dieses Workspace ist nicht mehr auf dem Datenträger.",
        worktreeNotReady: "Dieser Workspace ist nicht bereit.",
        projectCloning: "Dieses Projekt wird noch geklont.",
        projectFailed: "Dieses Projekt konnte nicht geklont werden.",
        projectMissing: "Der Ordner dieses Projekts ist nicht mehr auf dem Datenträger.",
        projectNotReady: "Dieses Projekt ist nicht bereit.",
    },
    thinking: {
        off: "Aus",
        on: "An",
        minimal: "Minimal",
        low: "Niedrig",
        medium: "Mittel",
        high: "Hoch",
        xhigh: "Sehr hoch",
        max: "Maximum",
        ultra: "Ultra",
        persistent: "Dauerhaft",
    },
    permissions: {
        auto: "Auto",
        fullAccess: "Vollzugriff",
    },
    fileLink: {
        readOnly:
            "Diese Datei gehört zu einem anderen Workspace und wird daher schreibgeschützt geöffnet.",
        offline: "Happy ist gerade nicht verbunden, daher konnte die Datei nicht gelesen werden.",
        stillPreparing: "Dieser Workspace wird noch vorbereitet.",
        cloudNoWorkspaces:
            "Happy Cloud hat keine Workspaces, aus denen eine Datei gelesen werden könnte.",
        agentMissing: "Diesen Agenten gibt es auf diesem Happy Agent nicht.",
        agentArchived: "Dieser Agent wurde archiviert.",
        workspaceMissing: "Diesen Workspace gibt es auf diesem Happy Agent nicht.",
        workspaceArchived: "Dieser Workspace wurde archiviert.",
        workspaceFailed:
            "Dieser Workspace konnte nicht erstellt werden und hat daher keine Dateien.",
        noSuchFile: "Diese Datei gibt es in diesem Workspace nicht.",
    },
    tunnels: {
        nameEmpty: select("what", {
            route: "Gib dem Endpunkt einen Namen.",
            tunnel: "Gib dem Tunnel einen Namen.",
        }),
        nameTooLong: "Der Name darf höchstens {max} Zeichen lang sein.",
        upstreamFormat:
            "Gib das Upstream-Ziel als http://host:port oder https://host:port ein, so wie die Tunnel-Maschine es erreicht.",
        upstreamPath: "Das Upstream-Ziel besteht nur aus Host und Port, ohne Pfad.",
        hostFormat:
            "Gib den Host, den Agenten verwenden, als DNS-Namen ein, z. B. grafana.internal, ohne Schema oder Port.",
        headerName: "Gib den Header-Namen der Zugangsdaten ein, z. B. Authorization.",
        headerPrefix: "Das Header-Präfix darf höchstens 32 Zeichen lang sein.",
        valueLength: "Der Wert der Zugangsdaten ist 16 bis 4.096 Zeichen lang.",
        valueCharacters:
            "Der Wert der Zugangsdaten besteht aus druckbaren ASCII-Zeichen außer [ und ].",
        noJoinCommand: "Happy Cloud hat keinen Beitrittsbefehl gesendet.",
        revokedOrHidden: "{name} wurde widerrufen oder wird dir nicht mehr angezeigt.",
        alreadyRevoked: "{name} wurde bereits widerrufen oder wird dir nicht mehr angezeigt.",
        alreadyRemoved: "{name} wurde bereits entfernt.",
        endpointNameEmpty: "Gib dem Endpunkt einen Namen.",
        addressFormat:
            "Gib die Adresse so ein, wie die Tunnel-Maschine sie erreicht, zum Beispiel http://127.0.0.1:11434.",
        keyShort:
            "Schlüssel mit weniger als 16 Zeichen können nicht verwendet werden, weil Happy sie nicht sicher aus Antworten entfernen könnte.",
        keyCharacters:
            "Der Schlüssel besteht aus höchstens 4.096 druckbaren ASCII-Zeichen außer [ und ].",
        noEndpoint: "Der Server hat nicht mitgeteilt, welchen Endpunkt er hinzugefügt hat.",
        endpointChanged: "Der Endpunkt wurde inzwischen geändert. Versuche es erneut.",
    },
    configChanges: {
        effortNone: "Keiner",
        effortMinimal: "Minimal",
        effortLow: "Niedrig",
        effortMedium: "Mittel",
        effortHigh: "Hoch",
        effortXhigh: "Sehr hoch",
        effortMax: "Maximum",
        effortUltra: "Ultra",
        effortPersistent: "Dauerhaft",
        speedDefault: "Standard",
        speedFast: "Schnell",
        model: "Modell {before} → {after}",
        account: "Konto {before} → {after}",
        accountChanged: "Konto geändert",
        provider: "Anbieterauswahl geändert: {before} → {after}",
        effort: "Aufwand {before} → {after}",
        permissions: "Berechtigungen {before} → {after}",
        speed: "Geschwindigkeit {before} → {after}",
    },
    secrets: {
        storeUnavailable: "Der Secret-Speicher ist nicht mehr verfügbar.",
        gone: "Dieses Secret existiert nicht mehr.",
        noTwoFactor:
            "Dieses Secret ist weg, oder dieser Server kann noch keine 2FA-Codes erstellen.",
        codeUnreadable:
            "Happy konnte den Code vom Server nicht lesen. Aktualisiere Happy und versuche es erneut.",
        cloudUnavailable: "Happy Cloud ist nicht verfügbar.",
        storeGone: "Der Secret-Speicher ist nicht mehr verfügbar.",
        agentUnavailable: "Dieser Happy Agent ist nicht verfügbar.",
    },
    upload: {
        empty: "Diese Datei ist leer.",
        photoTooLarge: "Fotos dürfen höchstens 50 MB groß sein.",
        fileTooLarge: "Dateien dürfen höchstens 500 MB groß sein.",
        invalidProgress: "Der Server hat einen ungültigen Upload-Fortschritt zurückgegeben.",
        invalidRange: "Der Server hat einen ungültigen Bytebereich zurückgegeben.",
        processing: "Der Server hat diese Datei noch nicht fertig verarbeitet.",
        chunkUnacknowledged: "Der Server hat den hochgeladenen Teil nicht bestätigt.",
        videoNotUploaded: "Dieses Video wurde nicht hochgeladen.",
        noPoster:
            "Für dieses Video konnte keine Vorschau erstellt werden, daher kann es nicht gesendet werden.",
        invalidPoster: "Der Server hat ein ungültiges Vorschaubild für das Video zurückgegeben.",
    },
    chat: {
        attachedImage: "Angehängtes Bild",
        notOpen: "Dieser Chat ist nicht geöffnet.",
        loadingEarlier: "Ältere Nachrichten werden geladen…",
        earlierUnavailable: "Ältere Nachrichten nicht verfügbar",
        actionNotApplied: "Aktion nicht ausgeführt",
        closedBeforeSent: "Der Chat wurde geschlossen, bevor das gesendet wurde.",
        failureGone: "Dieser Fehler ist nicht mehr im Chat.",
        failureHandled: "Dieser Fehler wurde bereits behandelt.",
        notReady: "Der Chat ist nicht bereit.",
        usageUnavailable: "Die Nutzung ist noch nicht verfügbar.",
    },
    teams: {
        notHeld:
            "Du kannst nur vergeben oder entziehen, was du selbst hast, und hiermit würde eine Berechtigung vergeben oder entzogen, die du nicht hast.",
        notOwner:
            "Nur wer Inhaberrechte hat, kann die Inhaberrolle vergeben oder entziehen oder jemanden mit Inhaberrechten einladen.",
        ownerOnly:
            "Nur Personen mit Inhaberrechten haben diese Berechtigung; kein Team kann sie erhalten.",
        unknownPermission: "Diese Berechtigung gibt es auf diesem Server nicht mehr.",
        teamCycle: "Damit läge das Team in sich selbst, daher wurde es nicht hinzugefügt.",
        tooManyNested: "Dieses Team enthält bereits so viele Teams wie erlaubt.",
        tooManyTeams: "Dieser Server hat bereits so viele Teams wie erlaubt.",
        lastOwner: "Der Server braucht zuerst eine weitere Person mit Inhaberrechten.",
        derivedTeam:
            "Inhaber, Mitglieder, Geteilte Bots und Externe Personen richten sich nach dem Server selbst: Niemand wird ihnen hinzugefügt oder daraus entfernt, kein Team kommt hinein, und sie können nicht gelöscht werden. Geteilte Bots und Externe Personen haben keine Berechtigungen; Richtlinien legen fest, was sie tun dürfen.",
        teamTaken:
            "Ein Team mit der ID dieses Namens existiert bereits. Wähle einen anderen Namen.",
        noTeamsYet: "Dieser Server hat noch keine Teams. Sie kommen mit seinem nächsten Update.",
        nameEmpty: "Gib dem Team einen Namen.",
        nameTooLong: "Der Name eines Teams hat höchstens {max} Zeichen.",
        descriptionTooLong: "Die Beschreibung eines Teams hat höchstens {max} Zeichen.",
        deletedMeanwhile: "Dieses Team wurde inzwischen gelöscht.",
    },
    sessions: {
        layoutTabsMax:
            "Ein Layout hat höchstens 64 Tabs. Schließe einen, um einen neuen zu öffnen.",
        botGone: "Dieser Bot wird nicht mehr aufgeführt.",
        threadNotCreated:
            "Der neue Thread wurde eventuell nicht erstellt: {error} Prüfe die Aufgabenliste, bevor du es erneut versuchst.",
        threadNotCreatedNamed:
            "„{name}“ wurde eventuell nicht erstellt: {error} Prüfe die Aufgabenliste, bevor du es erneut versuchst.",
        threadSetupUnconfirmed:
            "Der neue Thread wurde erstellt, aber seine Einrichtung wurde nicht bestätigt: {error} Prüfe die Aufgabe, bevor du es erneut versuchst.",
        threadSetupUnconfirmedNamed:
            "„{name}“ wurde erstellt, aber die Einrichtung wurde nicht bestätigt: {error} Prüfe die Aufgabe, bevor du es erneut versuchst.",
        workspaceUnlisted: "Der Workspace wird nicht mehr aufgeführt.",
    },
    messaging: {
        noPermission: "Dazu hast du hier keine Berechtigung.",
        channelNameTaken: "Ein Kanal mit diesem Namen existiert bereits.",
        closed: "Nachrichten sind hier deaktiviert.",
        noChannel: "Der Server hat ohne Kanal geantwortet.",
        channelNameEmpty: "Gib dem Kanal einen Namen.",
        pickSomeone: "Wähle aus, wem du schreiben willst.",
        dmMax: "Eine Direktnachricht umfasst höchstens {max} Personen.",
        unavailable: "Nachrichten sind hier nicht verfügbar.",
        sendFailed: "Diese Nachricht konnte nicht gesendet werden: {reason}",
        editFailed: "Diese Änderung konnte nicht gespeichert werden: {reason}",
        deleteFailed: "Diese Nachricht konnte nicht gelöscht werden: {reason}",
        channelClosed: "Dieser Kanal ist hier geschlossen.",
        channelUnread: "Dieser Kanal wurde noch nicht gelesen.",
        attachmentsMax: "Eine Nachricht kann bis zu 10 Anhänge haben.",
        downloadsUnavailable: "Datei-Downloads sind hier nicht verfügbar.",
        fileNotReturned: "Der Server hat die Datei nicht zurückgegeben.",
        replyDeleted: "Die Nachricht, auf die du antwortest, wurde gelöscht.",
        forwardFailed: "Die Nachricht konnte nicht weitergeleitet werden: {reason}",
        forwardDeleted: "Die Nachricht wurde gelöscht.",
        forwardUnavailable: "Die Nachricht oder der Zielchat ist nicht verfügbar.",
        messageUnfinished:
            "Die Nachricht wird noch geschrieben. Versuche es erneut, sobald sie fertig ist.",
        replyRefused: "Auf diese Nachricht kann nicht geantwortet werden.",
        forwardRefused: "Diese Nachricht kann nicht weitergeleitet werden.",
        messageUnavailable:
            "Diese Nachricht ist nicht verfügbar. Sie wurde eventuell gelöscht, oder du hast keinen Zugriff darauf.",
        browser: "Browser",
        someone: "Jemand",
    },
    profilePhoto: {
        format: "Das Profilfoto muss ein PNG-, JPEG- oder WebP-Bild sein.",
        size: "Das Profilfoto darf höchstens 8 MiB groß sein.",
        pixels: "Das Profilfoto darf höchstens 25 Megapixel haben.",
        sourceSize: "Wähle ein Bild mit höchstens 50 MiB.",
        sourcePixels: "Wähle ein Bild mit höchstens 50 Megapixeln.",
        unreadable:
            "Happy konnte dieses Bild nicht lesen. Versuche es mit einer anderen PNG-, JPEG- oder WebP-Datei.",
        changedElsewhere:
            "Das Profil wurde inzwischen an anderer Stelle geändert. Versuche es erneut.",
        noSavedProfile:
            "Happy Agent hat noch kein gespeichertes Profil für dich. Speichere zuerst deinen Namen.",
        agentUnreadable:
            "Happy Agent konnte dieses Bild nicht lesen. Versuche es mit einer anderen PNG-, JPEG- oder WebP-Datei.",
        removeFailed: "Happy Agent konnte das Foto nicht entfernen.",
        offline:
            "Happy ist gerade nicht verbunden. Versuche es erneut, sobald die Verbindung wieder steht.",
    },
    plugins: {
        connectionClosed: "Diese Happy-Cloud-Verbindung ist geschlossen.",
        noInstallation: "Die Antwort des Servers enthielt keine Installation.",
        fieldsRefused: "Einige Felder wurden abgelehnt.",
        noSignInAddress: "Der Server hat keine Anmeldeadresse angegeben.",
        noPlugins: "Dieser Server hat keine Plug-ins.",
    },
    members: {
        noEmail: "Dieser Server kann noch keine E-Mails senden. Erstelle stattdessen einen Link.",
        inviteClosed:
            "Diese Einladung wurde bereits angenommen oder widerrufen oder ist abgelaufen.",
        noInvite: "Der Server hat ohne Einladung geantwortet.",
        tooManyInvites:
            "Gerade wurden zu viele Einladungen erstellt. Versuche es in einer Minute erneut.",
        resendTooSoon:
            "Die E-Mail wurde vor weniger als einer Minute gesendet. Sende sie in einer Minute erneut.",
        tooManyChanges: "Gerade gab es zu viele Änderungen. Versuche es in einer Minute erneut.",
    },
    projectAdd: {
        noAnswer:
            "„{folder}“ konnte nicht hinzugefügt werden: Der Happy Agent dieser Maschine hat nicht geantwortet. Versuche es erneut.",
        unreadable:
            "„{folder}“ konnte nicht hinzugefügt werden: Der Happy Agent dieser Maschine hat eine Antwort gesendet, die Happy nicht lesen konnte.",
        missing: "„{folder}“ existiert nicht mehr.",
        notDirectory: "„{folder}“ ist eine Datei, kein Ordner.",
        inaccessible:
            "„{folder}“ kann nicht gelesen werden. Prüfe die Berechtigungen und versuche es erneut.",
        notGit: "„{folder}“ ist kein Git-Repository. Füge einen Ordner hinzu, der ein Repository enthält.",
        notTopLevel:
            "„{folder}“ liegt in einem Git-Repository. Wähle stattdessen den obersten Ordner des Repositorys.",
        managedNotReady: "„{folder}“ ist ein verwalteter Workspace, der noch nicht bereit ist.",
    },
    genUi: {
        termsUnreadable:
            "Die Secret-Anfrage des Agenten konnte nicht gelesen werden. Bitte den Agenten um eine neue Karte.",
        noSecretInAnswer: "Die Antwort des Servers enthielt kein Secret.",
        secretUnreadable:
            "Happy konnte dieses Secret nicht vom Server lesen. Aktualisiere Happy und versuche es erneut.",
        secretGone: "Dieses Secret ist weg, oder es ist nicht mit dir geteilt.",
        inlineCardsUnsupported:
            "Dieser Server kann noch keine Inline-Karten speichern. Bitte den Agenten um eine neue Karte.",
        secretUnnamed: "Der Agent wollte ein Secret verschieben, hat aber nicht gesagt, welches.",
        daemonTooOld:
            "Der Happy Agent dieser Maschine kann dieses Formular noch nicht speichern. Aktualisiere Happy Agent und versuche es erneut.",
        noSecretToChange: "Es gibt kein Secret zum Ändern.",
    },
    conversation: {
        formAnswered: "Formular beantwortet.",
        compactHint: "Führe /compact aus, um diese Sitzung zu reparieren.",
        failure: "Fehler",
        compacting: "Kontext wird komprimiert",
        compacted: "Kontext komprimiert",
    },
    compute: {
        ceilingNeedsLimit:
            "Für diesen Computer gilt eine Obergrenze von {max} gleichzeitigen Agenten, daher braucht er ein Limit.",
        limitWhole: "Das Limit ist eine ganze Zahl von Agenten, mindestens 1.",
        limitRange: "Das Limit ist eine ganze Zahl von Agenten zwischen 1 und {max}.",
        noInstallCommand: "Happy Cloud hat keinen Installationsbefehl gesendet.",
        nameEmpty: "Gib dem Computer einen Namen.",
        alreadyDeleted: "{name} wurde bereits gelöscht.",
        cantDelete: "Du kannst diesen Computer nicht löschen.",
    },
    panel: {
        terminalNumbered: "Terminal {number}",
        artifact: "Artefakt",
        newTab: "Neuer Tab",
        browser: "Browser",
        chatOpenFailed: "Dieser Chat konnte nicht geöffnet werden.",
    },
    cloudOnboarding: {
        chiefStartFailed: "Happy konnte {chief} nicht starten.",
        serverTimeout: "Happy konnte den Server nicht rechtzeitig erreichen. Versuche es erneut.",
        noEmailShareLink: "Dieser Server kann keine E-Mails senden. Teile stattdessen diesen Link.",
        noBrowserSignIn: "Dieses Plug-in hat auf diesem Server keine Anmeldung im Browser.",
        noBrowserSignInNamed: "{name} hat auf diesem Server keine Anmeldung im Browser.",
    },
    genUiResult: {
        yourComputer: "deinem Computer",
        approvedJoining: "Beitritt zu {computer} genehmigt.",
        deniedJoining: "Beitritt zu {computer} abgelehnt.",
        decidingFailed: "Entscheidung zu {computer} fehlgeschlagen.",
        plugin: "Plug-in",
        secret: "Secret",
        failed: "{title} fehlgeschlagen.",
        setUp: "{title} ist eingerichtet.",
        saved: "{title} ist gespeichert.",
        cloudClosed: "Diese Happy-Cloud-Verbindung ist geschlossen.",
        approvalUnavailable: "Diese Genehmigung ist nicht verfügbar.",
        answerNotTaken:
            "Deine Antwort wurde nicht angenommen. Bitte den Agenten, es erneut zu versuchen.",
    },
    policies: {
        stale: "Jemand hat diese Richtlinie geändert, während du sie bearbeitet hast. Lade sie neu und nimm deine Änderung dann erneut vor.",
        unavailable: "Die Richtlinien sind nicht mehr verfügbar.",
    },
    bridges: {
        portInvalid: select("port", {
            local: "Der Port auf diesem Computer muss eine Zahl von 1 bis 65535 sein.",
            localZero: "Der Port auf diesem Computer muss eine Zahl von 0 bis 65535 sein.",
            workspace: "Der Workspace-Port muss eine Zahl von 1 bis 65535 sein.",
            workspaceZero: "Der Workspace-Port muss eine Zahl von 0 bis 65535 sein.",
        }),
        notAvailable: "Das ist für diesen Workspace nicht verfügbar.",
    },
    payments: {
        subscriptionChanged:
            "Dieses Abo hat sich geändert. Prüfe die aktuellen Details, bevor du es erneut versuchst.",
        changeUnconfirmed:
            "Happy konnte die Änderung nicht bestätigen. Prüfe das Abo, bevor du es erneut versuchst.",
        noStripeAddress: "Der Server hat keine Stripe-Adresse angegeben.",
        topUpInvalid: "Dieser Betrag ist für eine Aufladung nicht möglich.",
        capInvalid: "Gib als Limit einen Betrag ein oder lass das Feld leer für kein Limit.",
    },
    files: {
        taskFiles: "Aufgabendateien",
        noComputer: "Mit diesem Chat ist kein Computer verbunden.",
        isFolder: "{name} ist ein Ordner.",
        noLongerThere: "{name} ist nicht mehr da.",
        cloudCantSave: "Happy Cloud kann hier noch keine Dateien speichern.",
        diffUnavailable: "Diff auf diesem Server noch nicht verfügbar.",
    },
    sandboxes: {
        noLongerListed: "{name} wird nicht mehr aufgeführt.",
    },
    connections: {
        reorderFailed: "Die Verbindungen konnten nicht neu angeordnet werden: {error}",
    },
    providerCredentials: {
        noProvider: "Der Server hat ohne Anbieter geantwortet.",
        providerIdTaken:
            "Die ID {id} ist bereits vergeben, daher wurde nichts gespeichert. Wähle eine andere ID.",
        providerSavedEarlier:
            "Ein früherer Versuch hat diesen Anbieter bereits gespeichert, und er wurde seitdem geändert. Diesmal wurde nichts gespeichert. Schließe dies, um ihn in der Liste zu sehen, oder drücke erneut, um einen weiteren Anbieter hinzuzufügen.",
        providerChanged:
            "Dieser Anbieter wurde geändert, seit du ihn geöffnet hast, daher wurde nichts gespeichert. Deine Eingaben sind noch hier. Wenn du jetzt speicherst, ersetzen sie den gespeicherten Stand.",
        providerKeysChanged:
            "Die gespeicherten Schlüssel dieses Anbieters wurden geändert, seit du ihn geöffnet hast, daher wurde nichts gespeichert. Deine Eingaben sind noch hier. Wenn du jetzt speicherst, werden die aktuellen Schlüssel gelöscht.",
        providerMoved:
            "Dieser Anbieter wurde auf den Endpunkt {endpoint} am Tunnel {tunnel} umgestellt, nachdem du ihn geöffnet hast, daher wurde nichts gespeichert. Deine Eingaben sind noch hier. Wenn du jetzt speicherst, ersetzen sie das.",
        providerMovedUnnamed:
            "Dieser Anbieter wurde auf einen Tunnel-Endpunkt umgestellt, nachdem du ihn geöffnet hast, daher wurde nichts gespeichert. Deine Eingaben sind noch hier. Wenn du jetzt speicherst, ersetzen sie das.",
        noModelList: "Der Server hat ohne Modellliste geantwortet.",
        serverAnswered: "Der Server hat mit {status} geantwortet.",
        noDeviceList: "Der Server hat ohne Geräteliste geantwortet.",
        customTestFailed: "Der Modellserver hat die Testanfrage nicht beantwortet.",
    },
    serviceTier: {
        fast: "Schnell",
        ultrafast: "Ultraschnell",
        regular: "Normal",
    },
    agents: {
        deleted: "Gelöschter Agent",
    },
    formRequests: {
        noLongerWaiting: "Diese Anfrage wartet nicht mehr.",
        onItsWay: "Deine Antwort ist unterwegs.",
        sendFailed: "Deine Antwort konnte nicht gesendet werden.",
        unreadable: "Happy hat so geantwortet, dass diese App es nicht lesen kann.",
    },
    terminal: {
        unavailable: "Terminals sind in dieser App nicht verfügbar.",
    },
    shares: {
        cantShare: "Du kannst das nicht teilen.",
        gone: "Es ist nicht mehr da, oder du kannst es nicht sehen.",
        tooMany: "Es wurde bereits mit zu vielen Personen geteilt.",
    },
    models: {
        loadFailed: "Die Modelle von Happy Agent konnten nicht geladen werden.",
        connectionClosed: "Diese Happy-Agent-Verbindung ist geschlossen.",
    },
    mediaDocument: {
        unreadable: "Das Dokument konnte nicht gelesen werden.",
        tooLarge: "Diese Datei ist zu groß für eine Vorschau. Lade sie herunter, um sie zu lesen.",
    },
    computerSetup: {
        noCommand: "Happy Cloud hat keinen Einrichtungsbefehl gesendet.",
        commandExpired: "Der Befehl ist abgelaufen.",
        cantAdd: "Dieser Server kann keine Computer hinzufügen.",
    },
    devices: {
        unsupported: "Dieser Server kann deine Geräte noch nicht auflisten.",
        unreadable: "Deine Geräte konnten nicht gelesen werden.",
    },
    subscriptions: {
        unreadable: "Happy konnte die Abos nicht lesen.",
        unconfirmed: "Happy konnte die Abo-Änderung nicht bestätigen.",
    },
    genUiForms: {
        unreachable: "Der Server war nicht erreichbar. Versuche es erneut.",
        sendFailed: "Senden fehlgeschlagen. Versuche es erneut.",
        checkAnswer: "Prüfe diese Antwort.",
        checkMarked: "Prüfe die markierten Antworten.",
    },
    repositories: {
        credentialForbidden:
            "Deine Rolle kann diese Zugangsdaten nicht verwenden. Wähle andere oder bitte die Person, die sie unter Einstellungen › Secrets verwaltet, sie für deine Rolle freizugeben.",
        changedMeanwhile:
            "Jemand hat dieses Repository gerade geändert. Sieh es dir noch einmal an und versuche es dann erneut.",
        checkoutFailed: "Das Repository konnte nicht ausgecheckt werden.",
    },
    computerMonitor: {
        unreachable:
            "Der Computer war nicht erreichbar. Die Verbindung wird automatisch erneut versucht.",
        sampleUnreadable:
            "Happy Cloud hat eine Messung gesendet, die diese Version von Happy nicht lesen kann. Es wird automatisch erneut versucht.",
    },
    pins: {
        limitReached:
            "Ein Chat kann höchstens {limit} angeheftete Nachrichten haben. Löse zuerst eine.",
    },
    pipelines: {
        versionUnreadable:
            "Diese Version liegt in einer Form vor, die diese App noch nicht lesen kann.",
        runUnreadable:
            "Happy Cloud hat mit einem Lauf geantwortet, den diese App nicht lesen kann.",
        pipelineUnreadable:
            "Happy Cloud hat mit einer Pipeline geantwortet, die diese App nicht lesen kann.",
    },
    experiments: {
        inbox: "Posteingang",
        voice: "Sprachanrufe",
        genuiFormsPreview: "Vorschau für GenUI-Formulare",
    },
    newTabSend: {
        openFailed: "Die Unterhaltung konnte nicht geöffnet werden. Versuch es noch einmal.",
        gone: "Diese Unterhaltung gibt es nicht mehr.",
        nothingToSend: "Nichts zu senden.",
        pickChannel: "Wähle einen Kanal.",
        pickSomeone: "Wähle eine Person.",
        messagingUnavailable: "Nachrichten sind auf diesem Server nicht verfügbar.",
        notSent: "Die Nachricht wurde nicht gesendet. Versuch es noch einmal.",
        tooLong: "Die Nachricht darf höchstens {max} Zeichen lang sein.",
    },
    messagingAgent: {
        yourAgent: "Dein Agent",
        everyoneInChannel: "Alle in diesem Kanal benachrichtigen",
        someone: "Jemand",
    },
});
