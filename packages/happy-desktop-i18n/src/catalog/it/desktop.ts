import { select, translation } from "../../message.js";
import type en from "../en/desktop.js";

export default translation<"it", typeof en>()({
    agentBroken: {
        askingToStop: "Richiesta di arresto a Happy Agent…",
        stopping: "Arresto di Happy Agent…",
        starting: "Avvio di Happy Agent…",
        reconnecting: "Riconnessione…",
        restartFailed: "Riavvio non riuscito. Copia i dettagli qui sotto per chiedere aiuto.",
        restart: "Riavvia Happy Agent",
        stopNow: "Arresta ora",
        reconnectWhenBack: "Happy si riconnetterà quando l’agente locale tornerà disponibile.",
        restartExternal: "Riavvia il tuo Happy Agent esterno per riconnetterti.",
        localNotRespondingTitle: "L’Happy Agent locale non risponde",
        brokenTitle: "Happy è in uno stato non funzionante",
        diagnosticDetails: "dettagli diagnostici",
        notResponding: "L’Happy Agent locale non risponde.",
    },
    agentSettings: {
        hostInvalid: "«{host}» non è un nome di host. Scrivilo come example.com o *.example.com.",
        hostsTooMany: "Si possono consentire al massimo {count} host.",
        nameNeeded: "Serve un nome.",
        textTooLong: "Il testo è troppo lungo da salvare. Accorcialo.",
        changedMeanwhile:
            "Qualcun altro lo ha cambiato mentre lo modificavi. Il tuo testo è ancora qui; salvando di nuovo sostituirà l’altro.",
        notRenamed: "Impossibile cambiare il nome. Riprova.",
    },
    agentUpdate: {
        cameBackLate: "Happy Agent non è tornato disponibile entro un minuto dall’arresto.",
        cameBackOnVersion: "Happy Agent è tornato con la versione {version}, non con la {target}.",
        unknownVersion: "sconosciuta",
    },
    browser: {
        pageCrashed: "Questa pagina ha smesso di rispondere ed è stata chiusa.",
        noWorkspace: "Il browser non ha un’area di lavoro di Happy Agent.",
        updateForWorkspaceBrowser: "Aggiorna Happy per usare il browser dell’area di lavoro.",
        proxyFailed: "Impossibile aprire il proxy del browser di Happy Agent.",
        updateForOwnProfile: "Aggiorna Happy per aprire i link nel tuo profilo del browser.",
        onlyLiveArtifactInline: "Solo un artefatto live può essere mostrato in linea.",
        tabNetworkEnded:
            "La rete di questa scheda è terminata e il suo agente ora ne usa un’altra. Apri una nuova scheda per continuare.",
        tabNetworkLost: "Impossibile ritrovare la rete di questa scheda.",
    },
    cloud: {
        signInFailed: "Accesso non riuscito.",
        createFailed: "Impossibile creare il server.",
        replacementFailed: "Happy non è riuscito a cambiare l’accesso su questo server. Riprova.",
        accountChanged: "Il tuo accesso a Happy Cloud è cambiato. Riapri l’elenco dei server.",
        stillSigningIn: "Happy sta ancora effettuando l’accesso a questo server. Riprova.",
        signInEnded: "Il tuo accesso a questo server è terminato.",
        signInToOpen: "Accedi a Happy Cloud per aprire questo server.",
        verifyFailed:
            "Happy non è riuscito a verificare il tuo account. Riapri l’elenco dei server per sostituire l’accesso salvato.",
        nameTaken: "Quel nome è già in uso.",
        waitlistNotReserved:
            "Impossibile entrare nella lista d’attesa, quindi @{name} non è ancora riservato. Riprova.",
        versionCantSignIn: "Questa versione di Happy non può accedere a Happy Cloud.",
        signOutFailed: "Happy non è riuscito a uscire dal server salvato qui. Riprova.",
        signInCancelled: "L’accesso è stato annullato.",
        notMember: "Questo account Happy Cloud non è membro di questo server.",
    },
    cloudJoin: {
        signInToJoin: "Accedi per partecipare.",
        couldNotAccept: "Happy Cloud non è riuscito ad accettare questo invito.",
        invitationForEmail: "Questo invito è per {email}. Accedi con quell’email per partecipare.",
    },
    cloudSignInNotice: {
        noChiefOfStaff: "L’Happy Agent di questo computer non sta eseguendo un Chief of Staff.",
        cantListTeams: "Questo Happy Agent non può elencare i team.",
        draftRefused: "{name} non ha potuto ricevere la bozza.",
    },
    waitlist: {
        readyTitle: "Il server Happy Cloud @{name} è pronto!",
        readyBody: "Non sei più in lista d’attesa. Fai clic per completarne la configurazione.",
    },
    debug: {
        debuggerFailed: "L’azione del debugger non è riuscita.",
        profilerFailed: "L’azione del profiler non è riuscita.",
    },
    gptLive: {
        wrongAgent: "Questa chiamata vocale agisce solo sul lavoro del proprio agente.",
        connectionClosed: "Questa connessione desktop non è più aperta.",
        needsDesktopApp:
            "Le chiamate vocali richiedono l’app desktop di Happy; questa finestra non può avviarle.",
        notOnCloud: "Le chiamate vocali non sono ancora disponibili sui server Happy Cloud.",
        agentOffline:
            "Questo agente non è connesso. Le chiamate funzioneranno di nuovo quando si riconnetterà.",
        agentOfflineNamed:
            "{name} è offline. Le chiamate funzioneranno di nuovo quando si riconnetterà.",
    },
    mediaPreview: {
        fileFallbackName: "il file",
    },
    thisComputer: {
        linkBroke: "Il collegamento di questo computer al server si è interrotto.",
    },
    connection: {
        closed: "Questa connessione a Happy Agent è chiusa.",
        conversationOpenFailed: "Happy non è riuscito ad aprire la tua conversazione.",
        noDailyUsageAgent: "Questo Happy Agent non registra l’utilizzo giornaliero.",
        noDailyUsageServer: "Questo server non registra l’utilizzo giornaliero.",
        catalogFailed:
            "Happy non è riuscito a leggere il catalogo dei modelli di questo Happy Agent.",
        notConnectedOrUpdating:
            "Happy non è connesso a questo Happy Agent in questo momento, oppure è in aggiornamento. Riprova quando si riconnette.",
        agentUnavailable: "Questo Happy Agent non è più disponibile.",
        chiefOfStaffArchived: "{chief} è archiviato.",
        unreadableAnswer:
            "Il server di Happy Agent ha dato una risposta che il client non è riuscito a leggere.",
    },
    hostServices: {
        requestFailed: "La richiesta al servizio desktop non è riuscita ({status}).",
        bridgesMissing: "L’app desktop non ha comunicato i suoi bridge.",
        bridgesStopped: "L’app desktop ha smesso di comunicare i suoi bridge.",
    },
    profile: {
        suggestedPhotoFailed: "Impossibile leggere la foto suggerita ({status}).",
        emptyProfile:
            "Happy Agent ha salvato un profilo vuoto. Aggiungi un nome e un’email, poi riprova.",
        nameSaveFailed: "Impossibile salvare il tuo nome. Controlla la connessione e riprova.",
        photoUploadFailed:
            "La tua foto non è stata caricata. Puoi aggiungerla più tardi in Impostazioni.",
        enterAuthorName: "Inserisci il nome con cui firmare il lavoro.",
        enterGitEmail: "Inserisci l’email usata per i commit Git.",
        nameBeforePhoto: "Salva prima il tuo nome, poi aggiungi una foto.",
        enterName: "Inserisci il tuo nome.",
    },
    providerClis: {
        couldNotDoThat: "Happy Agent non è riuscito a farlo.",
    },
    directory: {
        notOnCloud: "Quel server non è su Happy Cloud.",
        signInNotKept:
            "Happy non è riuscito a salvare l’accesso a questo server su questo computer.",
        pictureFailed:
            "Impossibile impostare l’immagine del server. Puoi cambiarla più tardi in Impostazioni.",
        connecting: "Connessione a questo Happy Agent.",
        disconnected: "Questo Happy Agent è disconnesso.",
        starting: "Questo Happy Agent si sta avviando.",
        reportedError: "Questo Happy Agent ha segnalato un errore.",
        waitingReady: "In attesa che questo Happy Agent sia pronto.",
        thisMac: "Questo Mac",
        signInToUse: "Accedi a questo server per usarlo.",
        signInStarted: "L’accesso a questo server è già iniziato.",
        noConnection: "Questo server non ha una connessione.",
        signInStopped: "L’accesso è stato interrotto.",
        noConnectionYet: "Il server non ha ancora una connessione.",
        signInUnfinished: "Happy non è riuscito a completare l’accesso a questo server.",
        notMember: "Non sei membro di questo server.",
        agentStarting: "Happy Agent si sta avviando.",
        notSetUp: "Happy Agent non è configurato su questo computer.",
        localDisconnected: "L’Happy Agent locale è disconnesso.",
        localConnecting: "Connessione all’Happy Agent locale.",
        cloudConnecting: "Connessione a Happy.",
        cloudDisconnected: "Happy è disconnesso.",
        cloudStarting: "Happy si sta avviando.",
        cloudReportedError: "Happy ha segnalato un errore.",
        cloudWaitingReady: "In attesa che Happy sia pronto.",
        cantStoreSignIn:
            "Questo computer non può conservare in modo sicuro il tuo accesso a Happy Cloud, quindi Happy non può mantenere il tuo posto in lista d’attesa dopo la chiusura.",
        openFailed: "Happy non è riuscito a completare l’apertura di questo server.",
    },
    localSetup: {
        cantReachAgent: "Happy non è riuscito a raggiungere Happy Agent. Riprova.",
        accountAddFailed: "Happy non è riuscito ad aggiungere quell’account. Riprova.",
        downloadFailed: "Happy non è riuscito a scaricare Happy Agent.",
        startFailed: "Happy non è riuscito ad avviare Happy Agent.",
        setupStateReadFailed:
            "Happy non è riuscito a leggere lo stato della configurazione iniziale.",
        downloadStateReadFailed:
            "Happy non è riuscito a leggere lo stato del download di Happy Agent.",
        connectionStateReadFailed:
            "Happy non è riuscito a leggere lo stato della connessione di Happy Agent.",
        restartAskFailed: "Happy non è riuscito a chiedere a Happy Agent di riavviarsi.",
        agentChanged: "L’Happy Agent locale è cambiato. Riprova.",
        firstConversationFailed: "Happy non è riuscito ad aprire la tua prima conversazione.",
        timedOut: "Tempo scaduto dopo {seconds} s",
        cantReachAgentShort: "Impossibile raggiungere Happy Agent",
        couldNotVerify: "Impossibile verificare",
        providerConfigUnreadable: "Impossibile leggere la configurazione del provider: {error}",
        noModelsEnabled: "Nessun modello attivato",
        signInLookupFailed: "Impossibile cercare il suo accesso: {error}",
        signInUnreadable: "Impossibile leggere il suo accesso",
        signInStartFailed: "Happy non è riuscito ad avviare quell’accesso.",
        notConnected: "Happy non è connesso a Happy Agent in questo momento. Riprova tra poco.",
        signInStopped: "L’accesso si è interrotto.",
        updateFailed: "Happy non è riuscito ad aggiornare Happy Agent.",
        setupStartFailed: "Happy non è riuscito ad avviare la configurazione di Happy Agent.",
        continueFailed: "Happy non è riuscito a proseguire la configurazione.",
        installStartFailed: "Happy non è riuscito ad avviare quell’installazione.",
        stopFailed: "Happy non è riuscito ad arrestarlo.",
        setupTokenUnsupported:
            "Questa versione di Happy Agent non accetta ancora un token di configurazione. Aggiorna Happy Agent, poi riprova.",
        sandboxSetupFailed: "Happy non è riuscito ad avviare la configurazione della sandbox.",
        sandboxSkipFailed: "Happy non è riuscito a saltare la configurazione della sandbox.",
        daemonUnreachable: "Happy non è riuscito a raggiungere il daemon di Happy Agent.",
        testRequestFailed: "La richiesta di prova non è riuscita",
        testRequestImpossible: "Happy Agent non è riuscito a inviarvi una richiesta di prova",
        openAiCompatible: "Compatibile con OpenAI",
    },
    connectionMenu: {
        completionAlways: "Sempre",
        completionFocused: "Quando in primo piano",
        completionNever: "Mai",
        completionSound: "Suono di completamento",
        clearNotifications: "Cancella tutte le notifiche",
    },
    window: {
        updateCheckFailed: "Il controllo degli aggiornamenti non è riuscito.",
        startingHere: "Avvio di Happy su questo computer…",
        addHappy: "Aggiungi Happy",
        happyStoppedWorking: "Happy ha smesso di funzionare",
        readingSettings: "Lettura delle impostazioni desktop…",
        chiefOfStaffUnavailable: "{chief} non è ancora disponibile. Riprova.",
        conversationUnavailable: "La conversazione di {name} non è ancora disponibile.",
    },
    protocol: {
        updating: "Aggiornamento di Happy Agent…",
        updateTo: "Aggiorna alla {version}",
        updateToLatest: "Aggiorna all’ultima versione",
        external:
            "Questo daemon è fornito da un ambiente di sviluppo esterno; aggiornalo lì e riconnettiti.",
        checkFailed: "Happy non è riuscito a cercare il suo aggiornamento: {error}",
        installVerified:
            "Installa l’aggiornamento verificato per riconnetterti con il protocollo attuale.",
        checking: "Happy sta cercando automaticamente un aggiornamento compatibile.",
        title: "Happy Agent non è aggiornato",
    },
    localOff: {
        setUp: "Configura questo computer",
        copy: "Configura Happy Agent per eseguire agenti sui file e sugli strumenti di questo computer. Happy Cloud funziona anche senza.",
        connectCloud: "Connetti a Happy Cloud",
        title: "Happy Agent non è in esecuzione qui",
    },
    cloudWeb: {
        signInToSee: "Accedi per vederlo qui.",
        openOrSignIn: "Aprilo nell’app Happy, oppure accedi per vederlo qui.",
        openInApp: "Aprilo nell’app Happy.",
        sharedWithYou: select("kind", {
            space: "Qualcuno ha condiviso uno Space con te",
            folder: "Qualcuno ha condiviso una cartella con te",
            agent: "Qualcuno ha condiviso un agente con te",
            artifact: "Qualcuno ha condiviso un artefatto con te",
            workspace: "Qualcuno ha condiviso un’area di lavoro con te",
            project: "Qualcuno ha condiviso un progetto con te",
            quest: "Qualcuno ha condiviso una missione con te",
            service: "Qualcuno ha condiviso un servizio con te",
            surface: "Qualcuno ha condiviso qualcosa con te",
            vault: "Qualcuno ha condiviso una cassaforte con te",
            computer: "Qualcuno ha condiviso un computer con te",
            repository: "Qualcuno ha condiviso un repository con te",
            user: "Qualcuno ha condiviso un profilo con te",
            channel: "Qualcuno ha condiviso un canale con te",
            file: "Qualcuno ha condiviso un file con te",
            settings: "Qualcuno ha condiviso una pagina di impostazioni con te",
            message: "Qualcuno ha condiviso un messaggio con te",
        }),
        inviteInvalid: "Questo invito non è valido",
        inviteExpired: "Questo invito è scaduto",
        inviteRevoked: "Questo invito è stato revocato",
        inviteExhausted: "Questo invito è esaurito",
        inviteAccepted: "Questo invito è già stato accettato",
        askForNew: "Chiedine uno nuovo a chi l’ha inviato.",
        invited: "Hai ricevuto un invito",
        joinNamed: "Unisciti a {name}",
        openingNow: "Apertura in corso…",
        expires: "Scade il {date}.",
        openToJoin: "Aprilo nell’app Happy per unirti.",
        signedInJoin: "Accesso effettuato. Unisciti per iniziare a lavorare con il tuo team.",
        signInToJoin: "Accedi con il tuo account Happy per unirti.",
    },
    webLink: {
        noun: select("kind", {
            space: "uno Space",
            folder: "una cartella",
            agent: "un agente",
            artifact: "un artefatto",
            workspace: "un’area di lavoro",
            project: "un progetto",
            quest: "una missione",
            service: "un servizio",
            surface: "una pagina",
            vault: "una cassaforte",
            user: "un profilo",
            channel: "un canale",
            computer: "un computer",
            repository: "un repository",
            file: "un file",
            settings: "una pagina di impostazioni",
            message: "un messaggio",
        }),
    },
    network: {
        offlineTitle: "Sei offline",
        offlineRetrying:
            "Sei offline. Happy si riconnetterà quando la connessione tornerà disponibile.",
        offlineOnce: "Sei offline. Connettiti a Internet e riprova.",
        noInternetTitle: "Nessuna connessione a Internet",
        noInternetRetrying:
            "La tua rete non è connessa a Internet. Se il Wi‑Fi richiede un accesso, effettualo e Happy si riconnetterà.",
        noInternetOnce:
            "La tua rete non è connessa a Internet. Se il Wi‑Fi richiede un accesso, effettualo e riprova.",
        blockedTitle: "La tua rete sta bloccando Happy",
        blocked:
            "La tua rete sta bloccando {target}. Prova un’altra rete o disattiva la VPN o il proxy.",
        cantConnectTitle: "Impossibile connettersi a {target}",
        cantConnectRetrying:
            "Happy non è riuscito a connettersi a {target}. Controlla la connessione a Internet. Happy continua a provare.",
        cantConnectOnce:
            "Happy non è riuscito a connettersi a {target}. Controlla la connessione a Internet e riprova.",
    },
    handbook: {
        versionWithoutText: "Il server ha restituito una versione del manuale senza il suo testo.",
        folderExists: "Qui c’è già una cartella chiamata «{name}».",
        folderExistsUnnamed: "Qui c’è già una cartella con quel nome.",
        folderNameSlash: "Il nome di una cartella non può contenere «/».",
        folderDepth:
            "Le cartelle si annidano al massimo per {depth} livelli e una cartella non può essere spostata dentro se stessa.",
        folderGone: "Quella cartella non esiste più.",
        privateSecurity:
            "Una pagina privata non può essere un documento di sicurezza e un documento di sicurezza non può essere spostato nella tua cartella privata.",
        securityRemoveNeeds:
            "Per rimuovere un documento di sicurezza serve il permesso di modificare i documenti di sicurezza.",
        securityToggleNeeds:
            "Per rendere una pagina un documento di sicurezza, o annullarlo, serve il permesso di modificare i documenti di sicurezza.",
        crossesPrivacy:
            "Le pagine private restano private: nulla passa tra la tua cartella privata e il manuale del team.",
        privateRoot: "La tua cartella privata non può essere rinominata, spostata o eliminata.",
        kilobytes: "{size} KB",
        alwaysBudget:
            "Gli elementi sempre nel contesto occuperebbero {size}, più dei {limit} assegnati a ogni agente. Disattiva prima «Sempre nel contesto» per un elemento.",
        alwaysBudgetUnknown:
            "Gli elementi sempre nel contesto occuperebbero più dei {limit} assegnati a ogni agente. Disattiva prima «Sempre nel contesto» per un elemento.",
        securityBudget:
            "I documenti di sicurezza occuperebbero {size}, più dei {limit} che legge il revisore Auto. Accorciane uno, oppure disattiva prima «Documento di sicurezza» per uno di essi.",
        securityBudgetUnknown:
            "I documenti di sicurezza occuperebbero più dei {limit} che legge il revisore Auto. Accorciane uno, oppure disattiva prima «Documento di sicurezza» per uno di essi.",
        closed: "Il manuale è chiuso.",
        cantAdd: "Non puoi aggiungere contenuti al manuale.",
        cantChange: "Non puoi modificare il manuale.",
        cantRemove: "Non puoi rimuovere pagine dal manuale.",
    },
    composer: {
        quoteWaitSent: "Attendi l’invio di questo messaggio",
        quoteVoiceDraft: "Una bozza vocale viene inviata senza citazioni",
        quoteMax: "Un messaggio può contenere al massimo {count} citazioni",
    },
    cloudInvite: {
        invalidLink:
            "Questo link di invito non è valido. Controlla il link o chiedi un nuovo invito.",
        signedOut: "Il tuo accesso a Happy Cloud è terminato. Accedi a Happy Cloud, poi riprova.",
        notListed: "Happy Cloud non elenca {server} per questo account.",
    },
    space: {
        fileLoadFailed: "Impossibile caricare {path} da questo Space.",
        fileIncomplete: "Il file {path} è incompleto.",
        memoryPermissionNotSaved: "Il server non ha salvato l’autorizzazione per la memoria.",
        invalidSpace: "Il server ha restituito uno Space non valido.",
    },
    artifactLabels: {
        outsideChat: "Fuori da una chat",
        aBot: "Un bot",
        aTask: "Un’attività",
        aProject: "Un progetto",
        aWorkspace: "Un’area di lavoro",
        projectWorkspace: "{project} / area di lavoro",
        aConversation: "Una conversazione",
        elsewhere: "Altrove",
        anAgent: "Un agente",
        you: "Tu",
        aPerson: "Una persona",
        someone: "Qualcuno",
        markdown: "Markdown",
        webPage: "Pagina web",
        image: "Immagine",
        imageSeries: "Serie di immagini",
        video: "Video",
        model: "Modello 3D",
        file: "File",
        document: "Documento",
        todoList: "Elenco di cose da fare",
        calendar: "Calendario",
        genUi: "Gen UI",
        artifact: "Artefatto",
    },
    artifact: {
        fileUnreadable: "Impossibile leggere il file dell’artefatto.",
        changedWhileDeciding:
            "Questo artefatto è cambiato mentre decidevi. Guarda la sua versione più recente, poi eliminalo di nuovo.",
        renameConflict: "Qualcuno l’ha modificato nel frattempo. Rinominalo di nuovo.",
    },
    general: {
        answerUnreadable: "Impossibile leggere la risposta del server.",
        agentNoLongerConnected: "Questo Happy Agent non è più connesso.",
        notAvailableHere: "Non disponibile qui.",
        networkFailed:
            "Happy non è riuscito a connettersi. Controlla la connessione a Internet e riprova.",
        openAiCompatible: "Compatibile con OpenAI",
    },
    form: {
        checkMarked: "Controlla le risposte evidenziate.",
        noLongerAnswerable: "Non è più possibile rispondere a questo modulo.",
    },
    mobileSetup: {
        readFailed: "Happy non è riuscito a leggere la configurazione di Happy Mobile.",
        pairingSaved:
            "L’abbinamento è salvato. Il controllo remoto riprende quando questo computer è online.",
        localAgentUnreachable:
            "Happy non riesce a raggiungere l’Happy Agent locale. Riconnettiti e riprova.",
    },
    video: {
        megabytes: "{size} MB",
        tooLarge:
            "Questo video supera {limit} e non è stato possibile ridurlo per farlo rientrare.",
        openTimeout: "L’apertura del video ha richiesto troppo tempo.",
        stalled: "Il video ha smesso di avanzare.",
        compressTimeout: "La riduzione del video ha richiesto troppo tempo.",
    },
    calls: {
        noSession: "Il server ha risposto senza una sessione.",
        closed: "Le chiamate sono chiuse qui.",
        turnedOff: "Le chiamate vocali sono disattivate su questo server.",
        noCall: "Il server ha risposto senza una chiamata.",
        callGone: "Questa chiamata non è più qui.",
        noRecording: "Il server non ha restituito la registrazione.",
        ended: "Questa chiamata è terminata.",
        notInCall: "Non partecipi più a questa chiamata.",
        unavailable: "Questo server non offre chiamate.",
        archived: "Questo canale è archiviato, quindi non può avere chiamate.",
    },
    cloudChat: {
        noAnotherServer: "La chat di questo server non può creare un altro server.",
        unreachable: "Happy Cloud non è raggiungibile in questo momento.",
        themeSystem: "Sistema",
        themeLight: "Chiaro",
        themeDark: "Scuro",
        sendFailed: "Happy non è riuscito a inviarlo alla chat.",
        readFailed: "Impossibile leggere la chat.",
        answerNotSent: "La tua risposta non è stata inviata.",
        questionClosed: "Quella domanda non è più aperta.",
        answerRefused: "Questa chat non accetta quella risposta.",
        answerTooLong: "È più di quanto accetti questa chat. Prova con una risposta più breve.",
        completeFailed: "Impossibile completare la chat.",
        notReady: "La chat non è pronta per essere completata.",
        themePicked: "Tema {theme} scelto",
    },
    voice: {
        needsSignIn:
            "Questo account vocale richiede un nuovo accesso. Accedi su Happy Agent, poi avvia una nuova chiamata.",
        apiKeyRejected:
            "OpenAI non ha accettato la chiave API di questo account. Aggiorna la chiave su Happy Agent, poi avvia una nuova chiamata.",
        forbidden:
            "Questo account non è autorizzato a usare la voce. Scegli un altro account in Impostazioni › Voce.",
        planUnsupported:
            "Il piano di questo account non include la voce. Scegli un altro account in Impostazioni › Voce.",
        usageExhausted:
            "Questo account ha esaurito la sua quota vocale. Riprova più tardi o scegli un altro account in Impostazioni › Voce.",
        setupTimeout:
            "La configurazione della voce ha richiesto troppo tempo. Avvia una nuova chiamata per riprovare.",
        readinessTimeout:
            "La voce non è stata pronta in tempo. Avvia una nuova chiamata per riprovare.",
        connectionLost:
            "La connessione vocale si è interrotta. Avvia una nuova chiamata per riconnetterti.",
        controlLost:
            "Happy Agent ha perso il contatto con questa finestra. Avvia una nuova chiamata per riconnetterti.",
        agentRestarted:
            "Happy Agent si è riavviato e la chiamata è terminata. Avvia una nuova chiamata quando torna disponibile.",
        connectAgent: "Connettiti a Happy Agent per usare GPT-Live.",
        agentNotReady: "Happy Agent non è pronto per una chiamata vocale.",
        noDesktopControl: "Questo Happy Agent non supporta il controllo desktop di GPT-Live.",
        apiKeyAccount: "{name} · Chiave API OpenAI",
        subscriptionAccount: "{name} · Abbonamento Codex",
        configureProvider:
            "Configura un abbonamento Codex o un provider API OpenAI attivo per usare GPT-Live.",
        availabilityFailed: "Impossibile verificare la disponibilità di GPT-Live.",
        micReleaseTimeout: "Impossibile rilasciare il microfono in tempo.",
        micRevokeFailed: "Impossibile revocare l’autorizzazione precedente del microfono.",
        micReleaseFailed: "Impossibile rilasciare il microfono.",
        callFailed:
            "La chiamata vocale non è riuscita. Avvia una nuova chiamata per riconnetterti.",
        agentEndedWhileStopping:
            "Happy Agent ha terminato la chiamata durante l’arresto. Avvia una nuova chiamata quando torna disponibile.",
        closeUnreachable: "Il comando di chiusura della voce non ha raggiunto Happy Agent.",
        closeUnconfirmed:
            "La connessione vocale è terminata prima che la chiusura potesse essere confermata.",
        closeMismatch: "La risposta di chiusura della voce non corrispondeva a questa finestra.",
        controlNotReady: "Il controllo vocale non è pronto.",
        contextContract:
            "Il contesto desktop della voce non corrispondeva al contratto di controllo.",
        contextTooLarge: "Il contesto desktop della voce ha superato il limite di dimensione.",
        controlDisconnected:
            "Il controllo vocale si è disconnesso. Avvia una nuova chiamata per riconnetterti.",
        invalidControlMessage:
            "Happy Agent ha inviato un messaggio di controllo vocale non valido.",
        controlEarlyData: "Il controllo vocale ha inviato dati prima dell’apertura.",
        controlMismatch:
            "Il controllo vocale non corrispondeva a questa chiamata e a questa finestra.",
        contextStartFailed: "Impossibile avviare il contesto desktop della voce.",
        handshakeRepeated: "Il controllo vocale ha ripetuto l’handshake iniziale.",
        readinessLost:
            "La voce ha perso la disponibilità del provider. Avvia una nuova chiamata per riconnetterti.",
        transcriptTiming: "La temporizzazione della trascrizione vocale non era valida.",
        actionTooEarly:
            "La voce ha richiesto un’azione desktop prima che il provider fosse pronto.",
        actionUnhandled: "Impossibile gestire l’azione vocale richiesta.",
        connectTimeout:
            "Tempo di connessione vocale scaduto. Avvia una nuova chiamata per riprovare.",
        accountUnavailable:
            "L’account vocale selezionato non è disponibile. Scegli un account attivo.",
        agentDisconnected: "Happy Agent si è disconnesso prima dell’inizio della chiamata vocale.",
        micDenied: "L’accesso al microfono è stato negato.",
        mediaFailed: "Impossibile connettere l’audio della voce.",
        contextDoesNotFit:
            "Il contesto desktop della voce non rientrava nella richiesta di connessione.",
        responseMismatch:
            "La risposta di connessione vocale non corrispondeva a questa chiamata e a questo account.",
        unsupportedAddress:
            "Happy Agent ha fornito un indirizzo di controllo vocale non supportato.",
        startFailed: "Impossibile avviare la chiamata vocale.",
        ended: "La chiamata vocale è terminata.",
        notAvailable: "La voce non è disponibile su questo agente.",
        chooseAccount: "Scegli un account vocale per questo agente nelle impostazioni Voce.",
        configureProviderOnAgent:
            "Configura un abbonamento Codex o un provider API OpenAI attivo su questo agente per usare la voce.",
        connectFailed: "Impossibile connettere la chiamata vocale.",
        buildUnsupported: "Questa build desktop non supporta le chiamate GPT-Live.",
        availabilityCheckFailed:
            "Impossibile verificare la disponibilità della voce. Controlla la connessione di questo agente.",
        previousNotClosed: "Impossibile confermare la chiusura della chiamata vocale precedente.",
    },
    task: {
        cloudNoProjects: "Happy Cloud non ha progetti né aree di lavoro.",
        endedBeforeAcceptance:
            "La connessione è terminata prima della conferma di accettazione del messaggio.",
        agentNoAnswer: "L’agente non ha risposto in tempo.",
        archiveForbidden: select("verb", {
            archive:
                "Non puoi archiviare «{name}». Può farlo solo il suo proprietario o il proprietario del team.",
            unarchive:
                "Non puoi ripristinare «{name}» dall’archivio. Può farlo solo il suo proprietario o il proprietario del team.",
        }),
        changedWhileLooking: "«{name}» è cambiato mentre lo guardavi. Riprova.",
        privateIsFinal: "Una volta avviato, «{name}» resta privato per sempre.",
        privacyOwnerOnly: "Solo il proprietario di «{name}» può cambiarne la privacy.",
        changedWhileRenaming: "«{name}» è cambiato mentre lo rinominavi. Riprova.",
        deleteNotPrivate: "Questa attività non è privata, quindi non può essere eliminata.",
        deleteNotPrivateNamed: "«{name}» non è privato, quindi non può essere eliminato.",
        deleteOwnerOnly: "Solo il proprietario di questa attività può eliminarla.",
        deleteOwnerOnlyNamed: "Solo il proprietario di «{name}» può eliminarlo.",
    },
    draft: {
        changed: "La bozza è cambiata. Riprova.",
        saveFailed: "Impossibile salvare la bozza. Riprova.",
        chiefOfStaffSaving: "La bozza di {chief} è ancora in salvataggio. Riprova.",
        endedBeforeSave:
            "La connessione è terminata prima della conferma del salvataggio della bozza.",
    },
    cloudMessages: {
        sessionChanged: "La sessione Cloud è cambiata.",
        stillConnecting: "Il tuo account Cloud si sta ancora connettendo.",
        taskNotSaved:
            "Impossibile salvare questa attività su questo dispositivo. Controlla lo spazio di archiviazione disponibile.",
        notConnected: "Cloud non è connesso.",
        uploadUnfinished: "Il caricamento di un file non è ancora terminato.",
        removedElsewhere: "Messaggio rimosso in un’altra finestra.",
        discarded: "Messaggio scartato.",
        cardChatNotStarted: "Il server non ha avviato la chat di questa scheda come richiesto.",
        stillConnectingShortly: "Il tuo account Cloud si sta ancora connettendo. Riprova tra poco.",
        messageNotSaved:
            "Impossibile salvare questo messaggio su questo dispositivo. Controlla lo spazio di archiviazione disponibile e riprova.",
        messageRefused: "Il messaggio non è stato accettato. La bozza locale viene conservata.",
        acceptanceUnconfirmed:
            "Impossibile confermare l’accettazione del messaggio. Controlla la conversazione prima di riprovare.",
        taskNotSavedRetry:
            "Impossibile salvare questa attività su questo dispositivo. Controlla lo spazio di archiviazione disponibile e riprova.",
    },
    activity: {
        subagent: "Subagente",
        retrying: "Nuovo tentativo",
        waiting: "In attesa",
        thinking: "Ragionamento",
        preparingTools: "Preparazione strumenti",
        runningTools: "Esecuzione strumenti",
        working: "Al lavoro",
        idle: "Inattivo",
    },
    compatibility: {
        outdated:
            "Happy Agent su questa macchina è alla versione {version}, ma questa build di Happy richiede una versione più recente.",
        outdatedMinimum:
            "Happy Agent su questa macchina è alla versione {version}, ma questa build di Happy richiede almeno la versione {minimum}.",
        compatible: "Il server di Happy Agent è compatibile.",
        checking: "Il controllo di compatibilità del server di Happy Agent è ancora in corso.",
    },
    calendar: {
        chooseDates: "Scegli una data di inizio e una di fine.",
        endsBeforeStart: "Finisce prima di iniziare.",
        tooLong: "Un evento può durare al massimo 366 giorni.",
        seriesEndsBeforeStart: "La serie finisce prima di iniziare.",
        chooseWeekday: "Scegli almeno un giorno della settimana.",
        eventUntitled: "un evento senza titolo",
        eventQuoted: "«{title}»",
        deletedFirst:
            "Qualcuno ha eliminato prima {event}, quindi la tua modifica non è stata salvata.",
        changedFirst:
            "Qualcuno ha modificato prima {event}, quindi la tua modifica non è stata salvata. Ora viene mostrata la sua versione.",
    },
    vault: {
        nameEmpty: "Assegna un nome.",
        nameArtifactSuffix: "Un nome non può terminare con «.artifact».",
        nameReserved: "Quel nome è riservato.",
        nameSlash: "Un nome non può contenere «/» o «\\».",
        nameControl: "Un nome non può contenere caratteri di controllo.",
        nameTooLong: "Quel nome è troppo lungo.",
        fileUnreadable: "Impossibile leggere il file.",
        appVersionUnreadable: "Impossibile leggere questa versione dell’app.",
        appFileUnreadable: "Impossibile leggere il file dell’app.",
        rootName: "Vault",
        accessLost:
            "Alcune tue modifiche a questo archivio non sono state salvate. Restano qui nel caso tu riottenga l’accesso.",
        versionGone: "Questa versione non è più conservata.",
        skillsUnsupportedRevert:
            "Questo server non può ancora riportare una cartella Skills a una cartella normale.",
        skillsUnsupported:
            "Questo server non può ancora trasformare una cartella in una cartella Skills.",
        nameUsedThat: "Quel nome è già usato in quella cartella.",
        nameUsedNamedThat: "«{name}» è già usato in quella cartella.",
        folderNotMade: "Impossibile creare la cartella «{path}».",
        versionNumberGone: "La versione {number} non è più conservata.",
        nameUsedNamedThis: "«{name}» è già usato in questa cartella.",
    },
    systemMonitor: {
        unreachable:
            "Impossibile raggiungere la macchina. La connessione viene ritentata automaticamente.",
    },
    vaultRetention: {
        maxVersions: "Conserva da 1 a 10.000 versioni.",
        maxAge: "Elimina le versioni dopo un periodo da 1 a 36.500 giorni.",
        keepAll: "Conserva ogni versione per un periodo da 0 a 36.500 giorni.",
        thinningSteps: "Usa al massimo 8 passaggi di sfoltimento.",
        stepAfter: "Avvia ogni passaggio dopo un periodo da 0 a 36.500 giorni.",
        stepEvery: "Conserva una versione ogni 1–3.650 giorni.",
        stepOrder: "Ogni passaggio deve iniziare dopo quello precedente.",
        trash: "Conserva il Cestino per un periodo da 1 a 3.650 giorni.",
    },
    surfaces: {
        noSharedSurfaces:
            "Questo Happy Agent non ha documenti, elenchi di cose da fare o calendari condivisi.",
        cantCreate: select("kind", {
            system_monitor: "Questo Happy Agent non può ancora creare monitor di sistema.",
            vault: "Questo Happy Agent non può ancora creare vault.",
        }),
        noSharedChats: "Questo Happy Agent non può ancora ospitare chat condivise.",
        cantHaveChat: "Questo elemento non può avere una chat.",
        kindCantHaveChat: select("kind", {
            system_monitor: "Questo monitor di sistema non può avere una chat.",
            chat: "Questa chat non può avere una chat.",
            vault: "Questo vault non può avere una chat.",
            artifact: "Questo artefatto non può avere una chat.",
            bot: "Questo bot non può avere una chat.",
            task: "Questa attività non può avere una chat.",
        }),
        connectionClosed: "Questa connessione è stata chiusa.",
        chatNotOpened: "La chat non è stata aperta.",
        kindNotMade: select("kind", {
            system_monitor: "Questo monitor di sistema non è stato creato.",
            chat: "Questa chat non è stata creata.",
            vault: "Questo vault non è stato creato.",
            artifact: "Questo artefatto non è stato creato.",
            bot: "Questo bot non è stato creato.",
            task: "Questa attività non è stata creata.",
        }),
    },
    theme: {
        system: "Sistema",
        light: "Chiaro",
        dark: "Scuro",
    },
    machinePlugins: {
        noSignIn: "I plugin di questa macchina non hanno un accesso.",
        cantInstallVersion: "Questa macchina non può installare questa versione.",
        noLongerOffered: "Questo plugin non è più offerto.",
        noServerSwitch:
            "I plugin di una macchina non hanno un interruttore valido per tutto il server.",
        noLabel: "I plugin di una macchina non hanno un’etichetta.",
        noDefaultTools: "I plugin di una macchina non hanno strumenti predefiniti.",
    },
    skills: {
        unreadable: "Impossibile leggere il suo SKILL.md.",
        invalid: "Il suo SKILL.md non è una skill valida.",
    },
    workspace: {
        cloudNoTerminals: "Happy Cloud non ha terminali.",
        fileNotChanged: "{path} non è più tra le modifiche di questo checkout.",
        commandNoArguments: "/{command} non accetta argomenti.",
        commandGone: "/{command} non è più disponibile.",
        groupGone: "Quel gruppo non è più elencato.",
        startFailed: "Impossibile avviare la conversazione.",
        alreadyBeingMade: select("kind", {
            task: "L’attività è già in fase di creazione.",
            bot: "Il bot è già in fase di creazione.",
        }),
        firstMessageNeeded: "Scrivi un primo messaggio per creare un’attività.",
        noChiefOfStaff: "Chief of Staff non è disponibile su questo Happy Agent.",
        cannotChooseFolder: "Questa finestra non può scegliere una cartella.",
        folderPickerFailed: "Impossibile aprire il selettore di cartelle. Riprova.",
        githubRepoFormat:
            "Inserisci un repository GitHub nel formato proprietario/repository o un URL GitHub.",
        dockerImageEmpty: "Indica l’immagine Docker in cui eseguire.",
        dockerImageSpaces: "Il nome di un’immagine Docker non può contenere spazi.",
    },
    slashCommands: {
        usage: "Utilizzo dei token della sessione.",
        tasks: "Mostra l’elenco delle attività della sessione.",
        agents: "Monitora i subagenti delegati.",
        goal: "Mostra l’obiettivo della sessione.",
        ps: "Elenca i terminali in background.",
        abort: "Interrompe l’esecuzione corrente.",
    },
    attachments: {
        maxFiles: "Un messaggio può contenere al massimo {count} file e immagini.",
        changed: "Questo allegato è cambiato. Allegalo di nuovo.",
        cloudChatOnly: "I file possono essere allegati solo in una chat Happy Cloud già esistente.",
        notAccepted: "Il server non ha accettato il file.",
        notSent: "Il server non ha inviato il file.",
        fileTooLarge:
            "{name} è troppo grande per essere allegato. I file possono occupare al massimo 500 MB.",
        photoTooLarge:
            "{name} è troppo grande per essere allegato. Le foto possono occupare al massimo 50 MB.",
    },
    pictures: {
        botPictureInvalid: "L’immagine deve essere PNG, JPEG o WebP, fino a 8 MiB e 25 megapixel.",
    },
    pluginJobs: {
        ship: "Rilascio",
        apps: "App mobili",
        web: "Web e navigazione",
        growth: "Crescita",
        githubSummary: "Codice, pull request, issue e CI",
        githubNeeds: "GitHub App o token",
        vercelSummary: "Deployment, log e domini",
        accessToken: "Token di accesso",
        cloudflareSummary: "DNS, Workers e Pages",
        apiToken: "Token API",
        kubernetesSummary: "Workload, log ed eventi",
        serviceAccountToken: "Token dell’account di servizio",
        appStoreSummary: "Build, TestFlight e recensioni",
        teamApiKey: "Chiave API del team",
        googlePlaySummary: "Release, schede e recensioni",
        serviceAccountKey: "Chiave dell’account di servizio",
        browserUseSummary: "Attività browser in hosting",
        apiKey: "Chiave API",
        browserbaseSummary: "Sessioni browser nel cloud",
        revenuecatSummary: "Abbonamenti e metriche",
        firecrawlSummary: "Estrai dati e cerca nel web",
        grafanaSummary: "Dashboard e avvisi",
        gitlabSummary: "Codice, merge request e CI",
        gitlabNeeds: "Accesso a GitLab",
        searchConsoleSummary: "Traffico di ricerca e indicizzazione",
        stripeSummary: "Pagamenti e clienti",
        telegramSummary: "Un bot a cui il tuo team può scrivere",
        botToken: "Token del bot",
        modelsSummary: "Modelli di molti laboratori",
        noSignIn: "Nessun accesso",
        mcpSummary: "Qualsiasi server MCP, tramite il suo indirizzo",
        serverAddress: "Indirizzo del server",
    },
    cloudProviders: {
        myAccount: "Il mio account",
        providerConnected: "{provider} connesso",
        nameNotSaved: "{done}, ma il suo nome non è stato salvato",
        codeExpired: "Codice scaduto",
        signInFailed: "Accesso non riuscito",
        signInRejected: "{provider} non ha accettato l’accesso. Riprova.",
        alreadyAdded: "Già aggiunto",
        createFailed: "Impossibile creare il provider",
        keyAdded: "Chiave API aggiunta",
        keyAddFailed: "Impossibile aggiungere la chiave",
        accessKeysAdded: "Chiavi di accesso aggiunte",
        accessKeysAddFailed: "Impossibile aggiungere le chiavi",
        claudeConnected: "Claude connesso",
        tokenAddFailed: "Impossibile aggiungere il token",
        notRemoved: "Non rimosso",
        notRenamed: "Non rinominato",
        notReplaced: "Non sostituito",
        partlyReplaced: "Sostituito in parte",
        connectionNotChanged: "Connessione non modificata",
        modelsUnconfirmed: "Il server non ha confermato i modelli del provider.",
        resetUnconfirmed: "Happy Cloud non ha confermato il ripristino. Riprova.",
        createdUnnamed: "Happy Cloud non ha indicato quale provider ha creato.",
    },
    availability: {
        reportedError: "Questo Happy Agent ha segnalato un errore.",
        showingLast: "Viene mostrato l’ultimo stato confermato.",
        showingLastReconnecting:
            "Viene mostrato l’ultimo stato confermato durante la riconnessione automatica.",
        unavailable: "Questo Happy Agent non è disponibile.",
        reconnectingAutomatically: "Riconnessione automatica.",
        notConnected: "Happy non è connesso a questo Happy Agent.",
        connecting: "Connessione a questo Happy Agent.",
        reconnecting: "Questo Happy Agent si sta riconnettendo.",
        stillConnecting: "Questo Happy Agent si sta ancora connettendo.",
        onlineVersion: "Happy Agent {version} è online.",
        online: "Happy Agent è online.",
        daemonError: "Il daemon di Happy Agent ha segnalato un errore.",
        waitingReachable: "In attesa che questo Happy Agent sia raggiungibile.",
        connectingEllipsis: "Connessione a questo Happy Agent…",
        reconnectingShowingLast:
            "Riconnessione a questo Happy Agent. Viene mostrato l’ultimo stato confermato.",
        reconnectAttempt:
            "Happy non è connesso a questo Happy Agent. Il tentativo di riconnessione {attempt} è automatico.",
        notConnectedReconnecting:
            "Happy non è connesso a questo Happy Agent. Riconnessione automatica.",
    },
    availabilityCloud: {
        reportedError: "Happy ha segnalato un errore.",
        unavailable: "Happy non è disponibile.",
        notConnected: "Non sei connesso a Happy.",
        connecting: "Connessione a Happy.",
        reconnecting: "Riconnessione a Happy.",
        stillConnecting: "Connessione a Happy ancora in corso.",
        waitingReachable: "In attesa che Happy sia raggiungibile.",
        connectingEllipsis: "Connessione a Happy…",
        reconnectingShowingLast: "Riconnessione a Happy. Viene mostrato l’ultimo stato confermato.",
        reconnectAttempt:
            "Non sei connesso a Happy. Il tentativo di riconnessione {attempt} è automatico.",
        notConnectedReconnecting: "Non sei connesso a Happy. Riconnessione automatica.",
    },
    inferenceDiscovery: {
        checkFailed: "Non ha superato il controllo.",
        cloudCantUse: "Happy Cloud non può ancora usarlo.",
        runForbidden:
            "Happy può cercare solo sul tuo computer e il tuo ruolo deve consentirti di aggiungere connessioni IA.",
        runUnavailable:
            "Questo computer non è connesso, oppure Happy non può ancora cercare su di esso.",
        runInterrupted: "La ricerca è stata interrotta.",
        runOffline: "Questo computer non si è connesso in tempo.",
        runRateLimited: "Happy ha cercato su questo computer troppe volte. Riprova tra un minuto.",
        origin: select("origin", {
            shell_env: "Dalla configurazione del terminale",
            happy_agent: "Da Happy Agent",
            codex: "Da Codex",
            claude_code: "Da Claude Code",
            grok: "Da Grok",
            aws: "Dalle impostazioni AWS",
        }),
        openAiKey: "Chiave API OpenAI",
        anthropicKey: "Chiave API Anthropic",
        grokKey: "Chiave API Grok",
        geminiKey: "Chiave API Gemini",
        providerKey: "Chiave API {provider}",
        subscription: "Abbonamento",
        endsIn: "termina con {last4}",
    },
    refusals: {
        groupUnread: "Happy sta ancora leggendo le aree di lavoro di questo Happy Agent.",
        groupUnlisted: "Quel progetto o quell’area di lavoro non è più elencato.",
        taskArchived:
            "Questa attività è archiviata. Solo il suo proprietario o un proprietario del team può ripristinarla.",
        taskArchivedOpen: "Questa attività è stata archiviata. Aprila di nuovo per ripristinarla.",
        taskRestoring: "Ripristino dell’attività…",
        taskArchiving:
            "Archiviazione in corso… L’attività torna disponibile appena l’archiviazione termina.",
        agentArchived: "Questo agente è archiviato. La sua conversazione resta qui da leggere.",
        botDisabled: "I criteri del server non ti consentono più di usare questo bot.",
        surfaceChatOther:
            "La cartella di una chat condivisa contiene solo la conversazione di quella chat.",
        worktreeCreating: "Quest’area di lavoro è ancora in fase di creazione.",
        worktreeFailed: "Impossibile creare quest’area di lavoro.",
        worktreeRemoving: "Quest’area di lavoro è in fase di rimozione.",
        worktreeRemoved: "Quest’area di lavoro è stata rimossa.",
        worktreeMissing: "La cartella di quest’area di lavoro non è più sul disco.",
        worktreeNotReady: "Quest’area di lavoro non è pronta.",
        projectCloning: "Questo progetto è ancora in fase di clonazione.",
        projectFailed: "Impossibile clonare questo progetto.",
        projectMissing: "La cartella di questo progetto non è più sul disco.",
        projectNotReady: "Questo progetto non è pronto.",
    },
    thinking: {
        off: "Disattivato",
        on: "Attivato",
        minimal: "Minimo",
        low: "Basso",
        medium: "Medio",
        high: "Alto",
        xhigh: "Extra alto",
        max: "Massimo",
        ultra: "Ultra",
        persistent: "Persistente",
    },
    permissions: {
        auto: "Auto",
        fullAccess: "Accesso completo",
    },
    fileLink: {
        readOnly:
            "Questo file appartiene a un’altra area di lavoro, quindi si apre in sola lettura.",
        offline:
            "Happy non è connesso in questo momento, quindi non è stato possibile leggere il file.",
        stillPreparing: "Quell’area di lavoro è ancora in preparazione.",
        cloudNoWorkspaces: "Happy Cloud non ha aree di lavoro da cui leggere un file.",
        agentMissing: "Quell’agente non esiste su questo Happy Agent.",
        agentArchived: "Quell’agente è stato archiviato.",
        workspaceMissing: "Quell’area di lavoro non esiste su questo Happy Agent.",
        workspaceArchived: "Quell’area di lavoro è stata archiviata.",
        workspaceFailed: "Impossibile creare quell’area di lavoro, quindi non ha file da mostrare.",
        noSuchFile: "Quell’area di lavoro non contiene quel file.",
    },
    tunnels: {
        nameEmpty: select("what", {
            route: "Assegna un nome all’endpoint.",
            tunnel: "Assegna un nome al tunnel.",
        }),
        nameTooLong: "Il nome può avere al massimo {max} caratteri.",
        upstreamFormat:
            "Inserisci l’upstream come http://host:porta o https://host:porta, come lo raggiunge la macchina del tunnel.",
        upstreamPath: "L’upstream è solo un host e una porta, senza percorso.",
        hostFormat:
            "Inserisci l’host usato dagli agenti come nome DNS, ad esempio grafana.internal, senza schema né porta.",
        headerName:
            "Inserisci il nome dell’intestazione della credenziale, ad esempio Authorization.",
        headerPrefix: "Il prefisso dell’intestazione può avere al massimo 32 caratteri.",
        valueLength: "Il valore della credenziale ha da 16 a 4096 caratteri.",
        valueCharacters:
            "Il valore della credenziale usa caratteri ASCII stampabili diversi da [ e ].",
        noJoinCommand: "Happy Cloud non ha inviato un comando di adesione.",
        revokedOrHidden: "{name} è stato revocato o non è più visibile per te.",
        alreadyRevoked: "{name} era già stato revocato o non è più visibile per te.",
        alreadyRemoved: "{name} era già stato rimosso.",
        endpointNameEmpty: "Assegna un nome all’endpoint.",
        addressFormat:
            "Inserisci l’indirizzo come lo raggiunge la macchina del tunnel, ad esempio http://127.0.0.1:11434.",
        keyShort:
            "Non si possono usare chiavi con meno di 16 caratteri, perché Happy non potrebbe rimuoverle dalle risposte in modo sicuro.",
        keyCharacters: "La chiave ammette fino a 4.096 caratteri ASCII stampabili, esclusi [ e ].",
        noEndpoint: "Il server non ha indicato quale endpoint ha aggiunto.",
        endpointChanged: "Nel frattempo l’endpoint è cambiato. Riprova.",
    },
    configChanges: {
        effortNone: "Nessuno",
        effortMinimal: "Minimo",
        effortLow: "Basso",
        effortMedium: "Medio",
        effortHigh: "Alto",
        effortXhigh: "Extra alto",
        effortMax: "Massimo",
        effortUltra: "Ultra",
        effortPersistent: "Persistente",
        speedDefault: "Predefinita",
        speedFast: "Veloce",
        model: "Modello {before} → {after}",
        account: "Account {before} → {after}",
        accountChanged: "Account cambiato",
        provider: "Selezione del provider cambiata: {before} → {after}",
        effort: "Impegno {before} → {after}",
        permissions: "Autorizzazioni {before} → {after}",
        speed: "Velocità {before} → {after}",
    },
    secrets: {
        storeUnavailable: "L’archivio dei segreti non è più disponibile.",
        gone: "Questo segreto non esiste più.",
        noTwoFactor:
            "Questo segreto non esiste più, oppure questo server non può ancora generare codici 2FA.",
        codeUnreadable:
            "Happy non è riuscito a leggere il codice dal server. Aggiorna Happy e riprova.",
        cloudUnavailable: "Happy Cloud non è disponibile.",
        storeGone: "L’archivio dei segreti non è più disponibile.",
        agentUnavailable: "Questo Happy Agent non è disponibile.",
    },
    upload: {
        empty: "Questo file è vuoto.",
        photoTooLarge: "Le foto possono occupare al massimo 50 MB.",
        fileTooLarge: "I file possono occupare al massimo 500 MB.",
        invalidProgress: "Il server ha restituito un avanzamento del caricamento non valido.",
        invalidRange: "Il server ha restituito un intervallo di byte non valido.",
        processing: "Il server non ha ancora finito di elaborare questo file.",
        chunkUnacknowledged: "Il server non ha confermato il blocco caricato.",
        videoNotUploaded: "Questo video non è stato caricato.",
        noPoster: "Impossibile creare un’anteprima di questo video, quindi non può essere inviato.",
        invalidPoster: "Il server ha restituito una copertina del video non valida.",
    },
    chat: {
        attachedImage: "Immagine allegata",
        notOpen: "Questa conversazione non è aperta.",
        loadingEarlier: "Caricamento dei messaggi precedenti…",
        earlierUnavailable: "Messaggi precedenti non disponibili",
        actionNotApplied: "Azione non applicata",
        closedBeforeSent: "La conversazione si è chiusa prima dell’invio.",
        failureGone: "Questo errore non è più nella conversazione.",
        failureHandled: "Questo errore è già stato gestito.",
        notReady: "La conversazione non è pronta.",
        usageUnavailable: "L’utilizzo non è ancora disponibile.",
    },
    teams: {
        notHeld:
            "Puoi dare o togliere solo ciò che possiedi anche tu, e questa operazione darebbe o toglierebbe un’autorizzazione che non hai.",
        notOwner:
            "Solo un proprietario può dare o togliere il ruolo di proprietario, o invitare un proprietario.",
        ownerOnly:
            "Solo i proprietari hanno questa autorizzazione; non può essere data a nessun team.",
        unknownPermission: "Questo server non ha più quell’autorizzazione.",
        teamCycle: "Il team finirebbe dentro se stesso, quindi non è stato aggiunto.",
        tooManyNested: "Questo team contiene già il numero massimo di team consentito.",
        tooManyTeams: "Questo server ha già il numero massimo di team consentito.",
        lastOwner: "Il server ha prima bisogno di un altro proprietario.",
        derivedTeam:
            "Owners, Members, Shared Bots ed External Users seguono il server stesso: nessuno vi viene aggiunto o tolto, nessun team vi entra e non possono essere eliminati. Shared Bots ed External Users non hanno autorizzazioni; sono i criteri a stabilire cosa possono fare.",
        teamTaken: "Esiste già un team con l’ID di questo nome. Scegli un altro nome.",
        noTeamsYet:
            "Questo server non ha ancora i team. Arriveranno con il prossimo aggiornamento.",
        nameEmpty: "Assegna un nome al team.",
        nameTooLong: "Il nome di un team può avere al massimo {max} caratteri.",
        descriptionTooLong: "La descrizione di un team può avere al massimo {max} caratteri.",
        deletedMeanwhile: "Questo team è stato eliminato nel frattempo.",
    },
    sessions: {
        layoutTabsMax:
            "Un layout può avere al massimo 64 schede. Chiudine una per aprirne un’altra.",
        botGone: "Questo bot non è più elencato.",
        threadNotCreated:
            "Il nuovo thread potrebbe non essere stato creato: {error} Controlla l’elenco delle attività prima di riprovare.",
        threadNotCreatedNamed:
            "«{name}» potrebbe non essere stato creato: {error} Controlla l’elenco delle attività prima di riprovare.",
        threadSetupUnconfirmed:
            "Il nuovo thread è stato creato, ma la sua configurazione non è stata confermata: {error} Controlla l’attività prima di riprovare.",
        threadSetupUnconfirmedNamed:
            "«{name}» è stato creato, ma la sua configurazione non è stata confermata: {error} Controlla l’attività prima di riprovare.",
        workspaceUnlisted: "L’area di lavoro non è più elencata.",
    },
    messaging: {
        noPermission: "Non hai l’autorizzazione per farlo qui.",
        channelNameTaken: "Esiste già un canale con quel nome.",
        closed: "La messaggistica è chiusa qui.",
        noChannel: "Il server ha risposto senza un canale.",
        channelNameEmpty: "Assegna un nome al canale.",
        pickSomeone: "Scegli a chi scrivere.",
        dmMax: "Un messaggio diretto può includere al massimo {max} persone.",
        unavailable: "La messaggistica non è disponibile qui.",
        sendFailed: "Impossibile inviare quel messaggio: {reason}",
        editFailed: "Impossibile salvare quella modifica: {reason}",
        deleteFailed: "Impossibile eliminare quel messaggio: {reason}",
        channelClosed: "Questo canale è chiuso qui.",
        channelUnread: "Questo canale non è ancora stato letto.",
        attachmentsMax: "Un messaggio può avere fino a 10 allegati.",
        downloadsUnavailable: "I download di file non sono disponibili qui.",
        fileNotReturned: "Il server non ha restituito il file.",
        replyDeleted: "Il messaggio a cui stai rispondendo è stato eliminato.",
        forwardFailed: "Impossibile inoltrare il messaggio: {reason}",
        forwardDeleted: "Il messaggio è stato eliminato.",
        forwardUnavailable: "Il messaggio o la chat di destinazione non è disponibile.",
        messageUnfinished: "Il messaggio è ancora in fase di scrittura. Riprova quando è completo.",
        replyRefused: "Non è possibile rispondere a questo messaggio.",
        forwardRefused: "Questo messaggio non può essere inoltrato.",
        messageUnavailable:
            "Questo messaggio non è disponibile. Potrebbe essere stato eliminato o potresti non avervi accesso.",
        browser: "Browser",
        someone: "Qualcuno",
    },
    profilePhoto: {
        format: "La foto del profilo deve essere un’immagine PNG, JPEG o WebP.",
        size: "La foto del profilo non può superare 8 MiB.",
        pixels: "La foto del profilo non può superare 25 megapixel.",
        sourceSize: "Scegli un’immagine non più grande di 50 MiB.",
        sourcePixels: "Scegli un’immagine non più grande di 50 megapixel.",
        unreadable:
            "Happy non è riuscito a leggere questa immagine. Prova un altro file PNG, JPEG o WebP.",
        changedElsewhere: "Il profilo è stato modificato altrove nel frattempo. Riprova.",
        noSavedProfile:
            "Happy Agent non ha ancora un tuo profilo salvato. Salva prima il tuo nome.",
        agentUnreadable:
            "Happy Agent non è riuscito a leggere questa immagine. Prova un altro file PNG, JPEG o WebP.",
        removeFailed: "Happy Agent non è riuscito a rimuovere la foto.",
        offline: "Happy non è connesso in questo momento. Riprova quando si riconnette.",
    },
    plugins: {
        connectionClosed: "Questa connessione a Happy Cloud è chiusa.",
        noInstallation: "La risposta del server non conteneva alcuna installazione.",
        fieldsRefused: "Alcuni campi sono stati rifiutati.",
        noSignInAddress: "Il server non ha fornito un indirizzo di accesso.",
        noPlugins: "Questo server non ha plugin.",
    },
    members: {
        noEmail: "Questo server non può ancora inviare email. Crea invece un link.",
        inviteClosed: "Quell’invito è già stato accettato, revocato o è scaduto.",
        noInvite: "Il server ha risposto senza un invito.",
        tooManyInvites: "Sono stati creati troppi inviti in poco tempo. Riprova tra un minuto.",
        resendTooSoon:
            "La sua email è partita meno di un minuto fa. Inviala di nuovo tra un minuto.",
        tooManyChanges: "Troppe modifiche in poco tempo. Riprova tra un minuto.",
    },
    projectAdd: {
        noAnswer:
            "Impossibile aggiungere «{folder}»: l’Happy Agent di questa macchina non ha risposto. Riprova.",
        unreadable:
            "Impossibile aggiungere «{folder}»: l’Happy Agent di questa macchina ha dato una risposta che Happy non è riuscito a leggere.",
        missing: "«{folder}» non esiste più.",
        notDirectory: "«{folder}» è un file, non una cartella.",
        inaccessible: "Impossibile leggere «{folder}». Controlla i permessi e riprova.",
        notGit: "«{folder}» non è un repository Git. Aggiungi una cartella che contenga un repository.",
        notTopLevel:
            "«{folder}» si trova all’interno di un repository Git. Scegli invece la cartella principale del repository.",
        managedNotReady: "«{folder}» è un’area di lavoro gestita non ancora pronta.",
    },
    genUi: {
        termsUnreadable:
            "Impossibile leggere la richiesta di segreto dell’agente. Chiedigli una nuova scheda.",
        noSecretInAnswer: "La risposta del server non conteneva alcun segreto.",
        secretUnreadable:
            "Happy non è riuscito a leggere questo segreto dal server. Aggiorna Happy e riprova.",
        secretGone: "Questo segreto non esiste più o non è condiviso con te.",
        inlineCardsUnsupported:
            "Questo server non può ancora salvare schede in linea. Chiedi all’agente una nuova scheda.",
        secretUnnamed: "L’agente ha chiesto di spostare un segreto, ma non ha detto quale.",
        daemonTooOld:
            "L’Happy Agent di questa macchina non può ancora salvare questo modulo. Aggiorna Happy Agent e riprova.",
        noSecretToChange: "Non c’è alcun segreto da modificare.",
    },
    conversation: {
        formAnswered: "Modulo compilato.",
        compactHint: "Prova a eseguire /compact per ripristinare questa sessione.",
        failure: "Errore",
        compacting: "Compattazione del contesto",
        compacted: "Contesto compattato",
    },
    compute: {
        ceilingNeedsLimit:
            "L’operatore di questo computer ha fissato un massimo di {max} agenti contemporanei, quindi serve un limite.",
        limitWhole: "Il limite è un numero intero di agenti, pari a 1 o più.",
        limitRange: "Il limite è un numero intero di agenti da 1 a {max}.",
        noInstallCommand: "Happy Cloud non ha inviato un comando di installazione.",
        nameEmpty: "Assegna un nome al computer.",
        alreadyDeleted: "{name} era già stato eliminato.",
        cantDelete: "Non puoi eliminare questo computer.",
    },
    panel: {
        terminalNumbered: "Terminale {number}",
        artifact: "Artefatto",
        newTab: "Nuova scheda",
        browser: "Browser",
        chatOpenFailed: "Impossibile aprire questa chat.",
    },
    cloudOnboarding: {
        chiefStartFailed: "Happy non è riuscito ad avviare {chief}.",
        serverTimeout: "Happy non è riuscito a raggiungere il server in tempo. Riprova.",
        noEmailShareLink: "Questo server non può inviare email. Condividi invece questo link.",
        noBrowserSignIn: "Questo plugin non ha un accesso tramite browser su questo server.",
        noBrowserSignInNamed: "{name} non ha un accesso tramite browser su questo server.",
    },
    genUiResult: {
        yourComputer: "il tuo computer",
        approvedJoining: "Accesso a {computer} approvato.",
        deniedJoining: "Accesso a {computer} negato.",
        decidingFailed: "Impossibile decidere su {computer}.",
        plugin: "Plugin",
        secret: "Segreto",
        failed: "{title}: operazione non riuscita.",
        setUp: "{title}: configurazione completata.",
        saved: "{title}: salvataggio completato.",
        cloudClosed: "Questa connessione a Happy Cloud è chiusa.",
        approvalUnavailable: "Questa approvazione non è disponibile.",
        answerNotTaken: "La tua risposta non è stata accettata. Chiedi all’agente di riprovare.",
    },
    policies: {
        stale: "Qualcuno ha modificato questo criterio mentre lo modificavi. Ricaricalo, poi applica di nuovo la tua modifica.",
        unavailable: "I criteri non sono più disponibili.",
    },
    bridges: {
        portInvalid: select("port", {
            local: "La porta su questo computer deve essere un numero da 1 a 65535.",
            localZero: "La porta su questo computer deve essere un numero da 0 a 65535.",
            workspace: "La porta dell’area di lavoro deve essere un numero da 1 a 65535.",
            workspaceZero: "La porta dell’area di lavoro deve essere un numero da 0 a 65535.",
        }),
        notAvailable: "Non è disponibile per questa area di lavoro.",
    },
    payments: {
        subscriptionChanged:
            "Questo abbonamento è cambiato. Controlla i dettagli più recenti prima di riprovare.",
        changeUnconfirmed:
            "Happy non è riuscito a confermare la modifica. Controlla l’abbonamento prima di riprovare.",
        noStripeAddress: "Il server non ha fornito un indirizzo Stripe.",
        topUpInvalid: "Una ricarica non può avere quell’importo.",
        capInvalid: "Un tetto è un importo, oppure vuoto per nessun tetto.",
    },
    files: {
        taskFiles: "File dell’attività",
        noComputer: "A questa conversazione non è collegato alcun computer.",
        isFolder: "{name} è una cartella.",
        noLongerThere: "{name} non è più lì.",
        cloudCantSave: "Happy Cloud non può ancora salvare file qui.",
        diffUnavailable: "Le differenze non sono ancora disponibili su questo server.",
    },
    sandboxes: {
        noLongerListed: "{name} non è più elencato.",
    },
    connections: {
        reorderFailed: "Impossibile riordinare le connessioni: {error}",
    },
    providerCredentials: {
        noProvider: "Il server ha risposto senza un provider.",
        providerIdTaken:
            "L’ID {id} è già in uso, quindi non è stato salvato nulla. Scegli un altro ID.",
        providerSavedEarlier:
            "Un tentativo precedente ha salvato questo provider, che da allora è cambiato. Questa volta non è stato salvato nulla. Chiudi per vederlo nell’elenco o premi di nuovo per aggiungere un altro provider.",
        providerChanged:
            "Questo provider è cambiato da quando l’hai aperto, quindi non è stato salvato nulla. Ciò che hai scritto è ancora qui: salvando ora sostituisce ciò che è memorizzato.",
        providerKeysChanged:
            "Le chiavi salvate di questo provider sono cambiate da quando l’hai aperto, quindi non è stato salvato nulla. Ciò che hai scritto è ancora qui: salvando ora si eliminano le chiavi che ha adesso.",
        providerMoved:
            "Questo provider è passato all’endpoint {endpoint} del tunnel {tunnel} dopo che l’hai aperto, quindi non è stato salvato nulla. Ciò che hai scritto è ancora qui: salvando ora sostituisce questa modifica.",
        providerMovedUnnamed:
            "Questo provider è passato a un endpoint di un tunnel dopo che l’hai aperto, quindi non è stato salvato nulla. Ciò che hai scritto è ancora qui: salvando ora sostituisce questa modifica.",
        noModelList: "Il server ha risposto senza un elenco di modelli.",
        serverAnswered: "Il server ha risposto {status}.",
        noDeviceList: "Il server ha risposto senza un elenco di dispositivi.",
        customTestFailed: "Il server dei modelli non ha risposto alla richiesta di prova.",
    },
    serviceTier: {
        fast: "Veloce",
        ultrafast: "Ultraveloce",
        regular: "Standard",
    },
    agents: {
        deleted: "Agente eliminato",
    },
    formRequests: {
        noLongerWaiting: "Questa richiesta non è più in attesa.",
        onItsWay: "La tua risposta è in arrivo.",
        sendFailed: "Impossibile inviare la tua risposta.",
        unreadable: "Happy ha risposto in un modo che questa app non riesce a leggere.",
    },
    terminal: {
        unavailable: "I terminali non sono disponibili in questa app.",
    },
    shares: {
        cantShare: "Non puoi condividere questo elemento.",
        gone: "Non è più lì, oppure non puoi vederlo.",
        tooMany: "È già stato condiviso con troppe persone.",
    },
    models: {
        loadFailed: "Impossibile caricare i modelli di Happy Agent.",
        connectionClosed: "Questa connessione a Happy Agent è chiusa.",
    },
    mediaDocument: {
        unreadable: "Impossibile leggere il documento.",
        tooLarge: "Questo file è troppo grande per l’anteprima. Scaricalo per leggerlo.",
    },
    computerSetup: {
        noCommand: "Happy Cloud non ha inviato un comando di configurazione.",
        commandExpired: "Il comando è scaduto.",
        cantAdd: "Questo server non può aggiungere computer.",
    },
    devices: {
        unsupported: "Questo server non può ancora elencare i tuoi dispositivi.",
        unreadable: "Impossibile leggere i tuoi dispositivi.",
    },
    subscriptions: {
        unreadable: "Happy non è riuscito a leggere gli abbonamenti.",
        unconfirmed: "Happy non è riuscito a confermare la modifica dell’abbonamento.",
    },
    genUiForms: {
        unreachable: "Impossibile raggiungere il server. Riprova.",
        sendFailed: "Invio non riuscito. Riprova.",
        checkAnswer: "Controlla questa risposta.",
        checkMarked: "Controlla le risposte evidenziate.",
    },
    repositories: {
        credentialForbidden:
            "Il tuo ruolo non può usare questa credenziale. Scegline un’altra, oppure chiedi a chi la gestisce in Impostazioni › Segreti di consentirne l’uso al tuo ruolo.",
        changedMeanwhile:
            "Qualcuno ha appena modificato questo repository. Controlla di nuovo, poi riprova.",
        checkoutFailed: "Impossibile eseguire il checkout del repository.",
    },
    computerMonitor: {
        unreachable:
            "Impossibile raggiungere il computer. La connessione viene ritentata automaticamente.",
        sampleUnreadable:
            "Happy Cloud ha inviato un campione che questa versione di Happy non riesce a leggere. Riprova automaticamente.",
    },
    pins: {
        limitReached:
            "Una conversazione può avere al massimo {limit} messaggi fissati. Prima rimuovine uno.",
    },
    pipelines: {
        versionUnreadable:
            "Questa versione è scritta in un formato che questa app non riesce ancora a leggere.",
        runUnreadable:
            "Happy Cloud ha risposto con un’esecuzione che questa app non riesce a leggere.",
        pipelineUnreadable:
            "Happy Cloud ha risposto con una pipeline che questa app non riesce a leggere.",
    },
    experiments: {
        inbox: "Posta in arrivo",
        voice: "Chiamate vocali",
        genuiFormsPreview: "Anteprima moduli GenUI",
    },
    newTabSend: {
        openFailed: "Impossibile aprire la conversazione. Riprova.",
        gone: "Quella conversazione non esiste più.",
        nothingToSend: "Niente da inviare.",
        pickChannel: "Scegli un canale.",
        pickSomeone: "Scegli qualcuno.",
        messagingUnavailable: "La messaggistica non è disponibile su questo server.",
        notSent: "Il messaggio non è stato inviato. Riprova.",
        tooLong: "Il messaggio può avere al massimo {max} caratteri.",
    },
    messagingAgent: {
        yourAgent: "Il tuo agente",
        everyoneInChannel: "Avvisa tutti in questo canale",
        someone: "Qualcuno",
    },
});
