import { select, translation } from "../../message.js";
import type en from "../en/desktop.js";

export default translation<"ca", typeof en>()({
    agentBroken: {
        askingToStop: "S'està demanant a Happy Agent que s'aturi…",
        stopping: "S'està aturant Happy Agent…",
        starting: "S'està iniciant Happy Agent…",
        reconnecting: "S'està tornant a connectar…",
        restartFailed: "No s'ha pogut reiniciar. Copia els detalls de sota per demanar ajuda.",
        restart: "Reinicia Happy Agent",
        stopNow: "Atura'l ara",
        reconnectWhenBack: "Happy es tornarà a connectar quan torni l'agent local.",
        restartExternal: "Reinicia el Happy Agent extern per tornar a connectar.",
        localNotRespondingTitle: "El Happy Agent local no respon",
        brokenTitle: "Happy no funciona correctament",
        diagnosticDetails: "detalls de diagnòstic",
        notResponding: "El Happy Agent local no respon.",
    },
    agentSettings: {
        hostInvalid: "«{host}» no és un nom de host. Escriu-lo com example.com o *.example.com.",
        hostsTooMany: "Es poden permetre com a màxim {count} hosts.",
        nameNeeded: "Necessita un nom.",
        textTooLong: "El text és massa llarg per desar-lo. Escurça'l.",
        changedMeanwhile:
            "Algú altre ho ha canviat mentre ho editaves. El teu text encara és aquí; si tornes a desar, substituirà l'altre.",
        notRenamed: "No s'ha pogut canviar el nom. Torna-ho a provar.",
    },
    agentUpdate: {
        cameBackLate: "Happy Agent no ha tornat en el minut següent a l'aturada.",
        cameBackOnVersion: "Happy Agent ha tornat amb la versió {version}, no la {target}.",
        unknownVersion: "desconeguda",
    },
    browser: {
        pageCrashed: "Aquesta pàgina ha deixat de respondre i s'ha tancat.",
        noWorkspace: "El navegador no té cap espai de treball de Happy Agent.",
        updateForWorkspaceBrowser:
            "Actualitza Happy per utilitzar el navegador de l'espai de treball.",
        proxyFailed: "No s'ha pogut obrir el servidor intermediari del navegador de Happy Agent.",
        updateForOwnProfile:
            "Actualitza Happy per obrir enllaços al teu propi perfil del navegador.",
        onlyLiveArtifactInline: "Només es pot mostrar integrat un artefacte en directe.",
        tabNetworkEnded:
            "La xarxa d'aquesta pestanya ha finalitzat i el seu agent ara n'utilitza una altra. Obre una pestanya nova per continuar.",
        tabNetworkLost: "No s'ha pogut tornar a trobar la xarxa d'aquesta pestanya.",
    },
    cloud: {
        signInFailed: "No s'ha pogut iniciar la sessió.",
        createFailed: "No s'ha pogut crear el servidor.",
        replacementFailed:
            "Happy no ha pogut canviar d'inici de sessió en aquest servidor. Torna-ho a provar.",
        accountChanged:
            "L'inici de sessió de Happy Cloud ha canviat. Torna a obrir la llista de servidors.",
        stillSigningIn:
            "Happy encara està iniciant la sessió en aquest servidor. Torna-ho a provar.",
        signInEnded: "La sessió en aquest servidor ha finalitzat.",
        signInToOpen: "Inicia la sessió a Happy Cloud per obrir aquest servidor.",
        verifyFailed:
            "Happy no ha pogut verificar el compte. Torna a obrir la llista de servidors per substituir l'inici de sessió desat.",
        nameTaken: "Aquest nom ja està agafat.",
        waitlistNotReserved:
            "No s'ha pogut entrar a la llista d'espera, així que encara no s'ha reservat @{name}. Torna-ho a provar.",
        versionCantSignIn: "Aquesta versió de Happy no pot iniciar la sessió a Happy Cloud.",
        signOutFailed:
            "Happy no ha pogut tancar la sessió del servidor desat aquí. Torna-ho a provar.",
        signInCancelled: "S'ha cancel·lat l'inici de sessió.",
        notMember: "Aquest compte de Happy Cloud no és membre d'aquest servidor.",
    },
    cloudJoin: {
        signInToJoin: "Inicia la sessió per unir-t'hi.",
        couldNotAccept: "Happy Cloud no ha pogut acceptar aquesta invitació.",
        invitationForEmail:
            "Aquesta invitació és per a {email}. Inicia la sessió amb aquest correu per unir-t'hi.",
    },
    cloudSignInNotice: {
        noChiefOfStaff: "El Happy Agent d'aquest ordinador no executa cap Chief of Staff.",
        cantListTeams: "Aquest Happy Agent no pot mostrar la llista d'equips.",
        draftRefused: "{name}: no s'ha pogut acceptar l'esborrany.",
    },
    waitlist: {
        readyTitle: "El servidor de Happy Cloud @{name} ja està a punt!",
        readyBody: "Ja no ets a la llista d'espera. Fes clic per acabar de configurar-lo.",
    },
    debug: {
        debuggerFailed: "L'acció del depurador ha fallat.",
        profilerFailed: "L'acció del perfilador ha fallat.",
    },
    gptLive: {
        wrongAgent: "Aquesta trucada de veu només actua sobre la feina del seu propi agent.",
        connectionClosed: "Aquesta connexió de Desktop ja no està oberta.",
        needsDesktopApp:
            "Les trucades de veu necessiten l'app d'escriptori de Happy; aquesta finestra no en pot fer.",
        notOnCloud: "Les trucades de veu encara no estan disponibles als servidors de Happy Cloud.",
        agentOffline:
            "Aquest agent no està connectat. Les trucades tornaran a funcionar quan es torni a connectar.",
        agentOfflineNamed:
            "{name}: sense connexió. Les trucades tornaran a funcionar quan es torni a connectar.",
    },
    mediaPreview: {
        fileFallbackName: "el fitxer",
    },
    thisComputer: {
        linkBroke: "L'enllaç d'aquest ordinador amb el servidor s'ha trencat.",
    },
    connection: {
        closed: "Aquesta connexió amb Happy Agent està tancada.",
        conversationOpenFailed: "Happy no ha pogut obrir la conversa.",
        noDailyUsageAgent: "Aquest Happy Agent no registra l'ús diari.",
        noDailyUsageServer: "Aquest servidor no registra l'ús diari.",
        catalogFailed: "Happy no ha pogut llegir el catàleg de models d'aquest Happy Agent.",
        notConnectedOrUpdating:
            "Happy no està connectat a aquest Happy Agent ara mateix, o s'està actualitzant. Torna-ho a provar quan es torni a connectar.",
        agentUnavailable: "Aquest Happy Agent ja no està disponible.",
        chiefOfStaffArchived: "{chief} està arxivat.",
        unreadableAnswer:
            "El servidor de Happy Agent ha donat una resposta que el client no pot llegir.",
    },
    hostServices: {
        requestFailed: "La sol·licitud al servei d'escriptori ha fallat ({status}).",
        bridgesMissing: "L'app d'escriptori no ha informat dels seus ponts.",
        bridgesStopped: "L'app d'escriptori ha deixat d'informar dels seus ponts.",
    },
    profile: {
        suggestedPhotoFailed: "No s'ha pogut llegir la foto suggerida ({status}).",
        emptyProfile:
            "Happy Agent ha desat un perfil buit. Afegeix un nom i un correu i torna-ho a provar.",
        nameSaveFailed: "No s'ha pogut desar el nom. Comprova la connexió i torna-ho a provar.",
        photoUploadFailed: "La foto no s'ha pujat. La pots afegir més tard a Configuració.",
        enterAuthorName: "Introdueix el nom amb què vols signar la feina.",
        enterGitEmail: "Introdueix el correu que s'utilitza per als commits de Git.",
        nameBeforePhoto: "Primer desa el nom i després afegeix una foto.",
        enterName: "Introdueix el teu nom.",
    },
    providerClis: {
        couldNotDoThat: "Happy Agent no ho ha pogut fer.",
    },
    directory: {
        notOnCloud: "Aquest servidor no és a Happy Cloud.",
        signInNotKept:
            "Happy no ha pogut desar l'inici de sessió d'aquest servidor en aquest ordinador.",
        pictureFailed:
            "No s'ha pogut definir la imatge del servidor. La pots canviar més tard a Configuració.",
        connecting: "S'està connectant a aquest Happy Agent.",
        disconnected: "Aquest Happy Agent està desconnectat.",
        starting: "Aquest Happy Agent s'està iniciant.",
        reportedError: "Aquest Happy Agent ha informat d'un error.",
        waitingReady: "S'està esperant que aquest Happy Agent estigui a punt.",
        thisMac: "Aquest Mac",
        signInToUse: "Inicia la sessió en aquest servidor per utilitzar-lo.",
        signInStarted: "L'inici de sessió en aquest servidor ja ha començat.",
        noConnection: "Aquest servidor no té connexió.",
        signInStopped: "S'ha aturat l'inici de sessió.",
        noConnectionYet: "El servidor encara no té connexió.",
        signInUnfinished: "Happy no ha pogut acabar d'iniciar la sessió en aquest servidor.",
        notMember: "No ets membre d'aquest servidor.",
        agentStarting: "Happy Agent s'està iniciant.",
        notSetUp: "Happy Agent no està configurat en aquest ordinador.",
        localDisconnected: "El Happy Agent local està desconnectat.",
        localConnecting: "S'està connectant al Happy Agent local.",
        cloudConnecting: "S'està connectant a Happy.",
        cloudDisconnected: "Happy està desconnectat.",
        cloudStarting: "Happy s'està iniciant.",
        cloudReportedError: "Happy ha informat d'un error.",
        cloudWaitingReady: "S'està esperant que Happy estigui a punt.",
        cantStoreSignIn:
            "Aquest ordinador no pot desar de manera segura l'inici de sessió de Happy Cloud, així que Happy no pot conservar el teu lloc a la llista d'espera un cop es tanqui.",
        openFailed: "Happy no ha pogut acabar d'obrir aquest servidor.",
    },
    localSetup: {
        cantReachAgent: "Happy no ha pogut contactar amb Happy Agent. Torna-ho a provar.",
        accountAddFailed: "Happy no ha pogut afegir aquest compte. Torna-ho a provar.",
        downloadFailed: "Happy no ha pogut baixar Happy Agent.",
        startFailed: "Happy no ha pogut iniciar Happy Agent.",
        setupStateReadFailed: "Happy no ha pogut llegir l'estat de la configuració inicial.",
        downloadStateReadFailed: "Happy no ha pogut llegir l'estat de la baixada de Happy Agent.",
        connectionStateReadFailed:
            "Happy no ha pogut llegir l'estat de la connexió de Happy Agent.",
        restartAskFailed: "Happy no ha pogut demanar a Happy Agent que es torni a iniciar.",
        agentChanged: "El Happy Agent local ha canviat. Torna-ho a provar.",
        firstConversationFailed: "Happy no ha pogut obrir la primera conversa.",
        timedOut: "Temps esgotat després de {seconds} s",
        cantReachAgentShort: "No s'ha pogut contactar amb Happy Agent",
        couldNotVerify: "No s'ha pogut verificar",
        providerConfigUnreadable: "No s'ha pogut llegir la configuració del proveïdor: {error}",
        noModelsEnabled: "No hi ha cap model activat",
        signInLookupFailed: "No s'ha pogut cercar el seu inici de sessió: {error}",
        signInUnreadable: "No s'ha pogut llegir el seu inici de sessió",
        signInStartFailed: "Happy no ha pogut començar aquest inici de sessió.",
        notConnected:
            "Happy no està connectat a Happy Agent ara mateix. Torna-ho a provar d'aquí a un moment.",
        signInStopped: "L'inici de sessió s'ha aturat.",
        updateFailed: "Happy no ha pogut actualitzar Happy Agent.",
        setupStartFailed: "Happy no ha pogut començar a configurar Happy Agent.",
        continueFailed: "Happy no ha pogut continuar la configuració.",
        installStartFailed: "Happy no ha pogut començar aquesta instal·lació.",
        stopFailed: "Happy no ho ha pogut aturar.",
        setupTokenUnsupported:
            "Aquesta versió de Happy Agent encara no accepta un testimoni de configuració. Actualitza Happy Agent i torna-ho a provar.",
        sandboxSetupFailed: "Happy no ha pogut començar la configuració de l'entorn aïllat.",
        sandboxSkipFailed: "Happy no ha pogut ometre la configuració de l'entorn aïllat.",
        daemonUnreachable: "Happy no ha pogut contactar amb el dimoni de Happy Agent.",
        testRequestFailed: "La sol·licitud de prova ha fallat",
        testRequestImpossible: "Happy Agent no hi ha pogut fer passar una sol·licitud de prova",
        openAiCompatible: "Compatible amb OpenAI",
    },
    connectionMenu: {
        completionAlways: "Sempre",
        completionFocused: "Quan té el focus",
        completionNever: "Mai",
        completionSound: "So en acabar",
        clearNotifications: "Esborra totes les notificacions",
    },
    window: {
        updateCheckFailed: "La comprovació d'actualitzacions ha fallat.",
        startingHere: "S'està iniciant Happy en aquest ordinador…",
        addHappy: "Afegeix Happy",
        happyStoppedWorking: "Happy ha deixat de funcionar",
        readingSettings: "S'està llegint la configuració de l'escriptori…",
        chiefOfStaffUnavailable: "{chief} encara no està disponible. Torna-ho a provar.",
        conversationUnavailable: "La conversa de {name} encara no està disponible.",
    },
    protocol: {
        updating: "S'està actualitzant Happy Agent…",
        updateTo: "Actualitza a la {version}",
        updateToLatest: "Actualitza a la darrera versió",
        external:
            "Aquest dimoni prové d'un entorn de desenvolupament extern; actualitza'l allà i torna a connectar.",
        checkFailed: "Happy no ha pogut comprovar si hi ha actualitzacions: {error}",
        installVerified:
            "Instal·la l'actualització verificada per tornar a connectar amb el protocol actual.",
        checking: "Happy està cercant automàticament una actualització compatible.",
        title: "Happy Agent no està actualitzat",
    },
    localOff: {
        setUp: "Configura aquest ordinador",
        copy: "Configura Happy Agent per executar agents amb els fitxers i les eines d'aquest ordinador. Happy Cloud funciona sense.",
        connectCloud: "Connecta't a Happy Cloud",
        title: "Happy Agent no s'està executant aquí",
    },
    cloudWeb: {
        signInToSee: "Inicia la sessió per veure-ho aquí.",
        openOrSignIn: "Obre-ho a l'app Happy o inicia la sessió per veure-ho aquí.",
        openInApp: "Obre-ho a l'app Happy.",
        sharedWithYou: select("kind", {
            space: "T'han compartit un Space",
            folder: "T'han compartit una carpeta",
            agent: "T'han compartit un agent",
            artifact: "T'han compartit un artefacte",
            workspace: "T'han compartit un espai de treball",
            project: "T'han compartit un projecte",
            quest: "T'han compartit una missió",
            service: "T'han compartit un servei",
            surface: "T'han compartit alguna cosa",
            vault: "T'han compartit una caixa forta",
            computer: "T'han compartit un ordinador",
            repository: "T'han compartit un repositori",
            user: "T'han compartit un perfil",
            channel: "T'han compartit un canal",
            file: "T'han compartit un fitxer",
            settings: "T'han compartit una pàgina de configuració",
            message: "T'han compartit un missatge",
        }),
        inviteInvalid: "Aquesta invitació no és vàlida",
        inviteExpired: "Aquesta invitació ha caducat",
        inviteRevoked: "Aquesta invitació s'ha revocat",
        inviteExhausted: "Aquesta invitació ja s'ha esgotat",
        inviteAccepted: "Aquesta invitació ja s'ha acceptat",
        askForNew: "Demana'n una de nova a qui te l'hagi enviada.",
        invited: "Tens una invitació",
        joinNamed: "Uneix-te a {name}",
        openingNow: "S'està obrint…",
        expires: "Caduca el {date}.",
        openToJoin: "Obre-la a l'app Happy per unir-t'hi.",
        signedInJoin: "Has iniciat la sessió. Uneix-t'hi per començar a treballar amb l'equip.",
        signInToJoin: "Inicia la sessió amb el teu compte de Happy per unir-t'hi.",
    },
    webLink: {
        noun: select("kind", {
            space: "un Space",
            folder: "una carpeta",
            agent: "un agent",
            artifact: "un artefacte",
            workspace: "un espai de treball",
            project: "un projecte",
            quest: "una missió",
            service: "un servei",
            surface: "una pàgina",
            vault: "una caixa forta",
            user: "un perfil",
            channel: "un canal",
            computer: "un ordinador",
            repository: "un repositori",
            file: "un fitxer",
            settings: "una pàgina de configuració",
            message: "un missatge",
        }),
    },
    network: {
        offlineTitle: "No tens connexió",
        offlineRetrying:
            "No tens connexió. Happy es tornarà a connectar quan tornis a tenir connexió.",
        offlineOnce: "No tens connexió. Connecta't a internet i torna-ho a provar.",
        noInternetTitle: "No hi ha connexió a internet",
        noInternetRetrying:
            "La teva xarxa no està connectada a internet. Si la Wi‑Fi requereix iniciar la sessió, fes-ho i Happy es tornarà a connectar.",
        noInternetOnce:
            "La teva xarxa no està connectada a internet. Si la Wi‑Fi requereix iniciar la sessió, fes-ho i torna-ho a provar.",
        blockedTitle: "La teva xarxa bloqueja Happy",
        blocked:
            "La teva xarxa bloqueja {target}. Prova una altra xarxa o desactiva la VPN o el servidor intermediari.",
        cantConnectTitle: "No es pot connectar a {target}",
        cantConnectRetrying:
            "Happy no s'ha pogut connectar a {target}. Comprova la connexió a internet. Happy continua intentant-ho.",
        cantConnectOnce:
            "Happy no s'ha pogut connectar a {target}. Comprova la connexió a internet i torna-ho a provar.",
    },
    handbook: {
        versionWithoutText: "El servidor ha respost amb una versió del manual sense el text.",
        folderExists: "Ja hi ha una carpeta anomenada «{name}» aquí.",
        folderExistsUnnamed: "Ja hi ha una carpeta amb aquest nom aquí.",
        folderNameSlash: "El nom d'una carpeta no pot contenir «/».",
        folderDepth:
            "Les carpetes es poden niar com a màxim {depth} nivells, i una carpeta no es pot moure dins d'ella mateixa.",
        folderGone: "Aquesta carpeta ja no existeix.",
        privateSecurity:
            "Una pàgina privada no pot ser un document de seguretat, i un document de seguretat no es pot moure a la carpeta privada.",
        securityRemoveNeeds:
            "Per eliminar un document de seguretat cal el permís per canviar documents de seguretat.",
        securityToggleNeeds:
            "Per convertir una pàgina en document de seguretat, o deixar que ho sigui, cal el permís per canviar documents de seguretat.",
        crossesPrivacy:
            "Les pàgines privades continuen sent privades: no es mou res entre la carpeta privada i el manual de l'equip.",
        privateRoot: "La carpeta privada no es pot canviar de nom, moure ni eliminar.",
        kilobytes: "{size} kB",
        alwaysBudget:
            "Els elements sempre en context ocuparien {size}, més que els {limit} que té cada agent. Primer desactiva «Sempre en context» en un element.",
        alwaysBudgetUnknown:
            "Els elements sempre en context ocuparien més que els {limit} que té cada agent. Primer desactiva «Sempre en context» en un element.",
        securityBudget:
            "Els documents de seguretat ocuparien {size}, més que els {limit} que llegeix el revisor d'Auto. Escurça'n un o, primer, desactiva «Document de seguretat» en un.",
        securityBudgetUnknown:
            "Els documents de seguretat ocuparien més que els {limit} que llegeix el revisor d'Auto. Escurça'n un o, primer, desactiva «Document de seguretat» en un.",
        closed: "El manual està tancat.",
        cantAdd: "No pots afegir res al manual.",
        cantChange: "No pots canviar el manual.",
        cantRemove: "No pots eliminar pàgines del manual.",
    },
    composer: {
        quoteWaitSent: "Espera que s'enviï aquest missatge",
        quoteVoiceDraft: "Un esborrany de veu s'envia sense cites",
        quoteMax: "Un missatge pot portar com a màxim {count} cites",
    },
    cloudInvite: {
        invalidLink:
            "Aquest enllaç d'invitació no és vàlid. Comprova l'enllaç o demana una invitació nova.",
        signedOut:
            "La sessió de Happy Cloud ha finalitzat. Inicia la sessió a Happy Cloud i torna-ho a provar.",
        notListed: "Happy Cloud no mostra {server} per a aquest compte.",
    },
    space: {
        fileLoadFailed: "No s'ha pogut carregar {path} d'aquest Space.",
        fileIncomplete: "El fitxer {path} està incomplet.",
        memoryPermissionNotSaved: "El servidor no ha desat el permís de memòria.",
        invalidSpace: "El servidor ha retornat un Space no vàlid.",
    },
    artifactLabels: {
        outsideChat: "Fora d'un xat",
        aBot: "Un bot",
        aTask: "Una tasca",
        aProject: "Un projecte",
        aWorkspace: "Un espai de treball",
        projectWorkspace: "{project} / espai de treball",
        aConversation: "Una conversa",
        elsewhere: "En un altre lloc",
        anAgent: "Un agent",
        you: "Tu",
        aPerson: "Una persona",
        someone: "Algú",
        markdown: "Markdown",
        webPage: "Pàgina web",
        image: "Imatge",
        imageSeries: "Sèrie d'imatges",
        video: "Vídeo",
        model: "Model 3D",
        file: "Fitxer",
        document: "Document",
        todoList: "Llista de tasques",
        calendar: "Calendari",
        genUi: "Gen UI",
        artifact: "Artefacte",
    },
    artifact: {
        fileUnreadable: "No s'ha pogut llegir el fitxer de l'artefacte.",
        changedWhileDeciding:
            "Aquest artefacte ha canviat mentre decidies. Mira'n la darrera versió i torna a eliminar-lo.",
        renameConflict: "Algú l'ha canviat mentrestant. Torna a canviar-ne el nom.",
    },
    general: {
        answerUnreadable: "No s'ha pogut llegir la resposta del servidor.",
        agentNoLongerConnected: "Aquest Happy Agent ja no està connectat.",
        notAvailableHere: "No disponible aquí.",
        networkFailed:
            "Happy no s'ha pogut connectar. Comprova la connexió a internet i torna-ho a provar.",
        openAiCompatible: "Compatible amb OpenAI",
    },
    form: {
        checkMarked: "Revisa les respostes marcades.",
        noLongerAnswerable: "Aquest formulari ja no es pot respondre.",
    },
    mobileSetup: {
        readFailed: "Happy no ha pogut llegir la configuració de Happy Mobile.",
        pairingSaved:
            "La vinculació s'ha desat. El control remot es reprendrà quan aquest ordinador estigui en línia.",
        localAgentUnreachable:
            "Happy no pot contactar amb el Happy Agent local. Torna a connectar i torna-ho a provar.",
    },
    video: {
        megabytes: "{size} MB",
        tooLarge: "Aquest vídeo supera els {limit} i no s'ha pogut reduir prou.",
        openTimeout: "El vídeo ha trigat massa a obrir-se.",
        stalled: "El vídeo ha deixat d'avançar.",
        compressTimeout: "El vídeo ha trigat massa a reduir-se.",
    },
    calls: {
        noSession: "El servidor ha respost sense cap sessió.",
        closed: "Les trucades estan tancades aquí.",
        turnedOff: "Les trucades de veu estan desactivades en aquest servidor.",
        noCall: "El servidor ha respost sense cap trucada.",
        callGone: "Aquesta trucada ja no és aquí.",
        noRecording: "El servidor no ha retornat l'enregistrament.",
        ended: "Aquesta trucada ha finalitzat.",
        notInCall: "Ja no ets en aquesta trucada.",
        unavailable: "Aquest servidor no ofereix trucades.",
        archived: "Aquest canal està arxivat, així que no hi pot haver trucades.",
    },
    cloudChat: {
        noAnotherServer: "El xat d'aquest servidor no pot crear un altre servidor.",
        unreachable: "Happy Cloud no està disponible ara mateix.",
        themeSystem: "Sistema",
        themeLight: "Clar",
        themeDark: "Fosc",
        sendFailed: "Happy no ha pogut enviar això al xat.",
        readFailed: "No s'ha pogut llegir el xat.",
        answerNotSent: "La resposta no s'ha enviat.",
        questionClosed: "Aquesta pregunta ja no està oberta.",
        answerRefused: "Aquest xat no accepta aquesta resposta.",
        answerTooLong: "És més del que accepta aquest xat. Prova amb una resposta més curta.",
        completeFailed: "No s'ha pogut completar el xat.",
        notReady: "El xat no està a punt per completar-se.",
        themePicked: "S'ha triat el tema {theme}",
    },
    voice: {
        needsSignIn:
            "Cal tornar a iniciar la sessió en aquest compte de veu. Inicia la sessió a Happy Agent i comença una trucada nova.",
        apiKeyRejected:
            "OpenAI no ha acceptat la clau d'API d'aquest compte. Actualitza la clau a Happy Agent i comença una trucada nova.",
        forbidden:
            "Aquest compte no pot utilitzar la veu. Tria un altre compte a Configuració › Veu.",
        planUnsupported:
            "El pla d'aquest compte no inclou la veu. Tria un altre compte a Configuració › Veu.",
        usageExhausted:
            "Aquest compte ha esgotat el límit de veu. Torna-ho a provar més tard o tria un altre compte a Configuració › Veu.",
        setupTimeout:
            "La veu ha trigat massa a configurar-se. Comença una trucada nova per tornar-ho a provar.",
        readinessTimeout:
            "La veu no ha estat a punt a temps. Comença una trucada nova per tornar-ho a provar.",
        connectionLost:
            "La connexió de veu s'ha interromput. Comença una trucada nova per tornar a connectar.",
        controlLost:
            "Happy Agent ha perdut el contacte amb aquesta finestra. Comença una trucada nova per tornar a connectar.",
        agentRestarted:
            "Happy Agent s'ha reiniciat i la trucada ha finalitzat. Comença una trucada nova quan torni.",
        connectAgent: "Connecta't a Happy Agent per utilitzar GPT-Live.",
        agentNotReady: "Happy Agent no està a punt per a una trucada de veu.",
        noDesktopControl: "Aquest Happy Agent no admet el control de l'escriptori amb GPT-Live.",
        apiKeyAccount: "{name} · clau d'API d'OpenAI",
        subscriptionAccount: "{name} · subscripció a Codex",
        configureProvider:
            "Configura una subscripció a Codex o un proveïdor d'OpenAI API activats per utilitzar GPT-Live.",
        availabilityFailed: "No s'ha pogut comprovar la disponibilitat de GPT-Live.",
        micReleaseTimeout: "No s'ha pogut alliberar el micròfon a temps.",
        micRevokeFailed: "No s'ha pogut revocar el permís anterior del micròfon.",
        micReleaseFailed: "No s'ha pogut alliberar el micròfon.",
        callFailed: "La trucada de veu ha fallat. Comença una trucada nova per tornar a connectar.",
        agentEndedWhileStopping:
            "Happy Agent ha finalitzat la trucada mentre s'aturava. Comença una trucada nova quan torni.",
        closeUnreachable: "L'ordre de tancament de la veu no ha arribat a Happy Agent.",
        closeUnconfirmed:
            "La connexió de veu ha finalitzat abans de poder confirmar-ne el tancament.",
        closeMismatch: "La resposta de tancament de la veu no correspon a aquesta finestra.",
        controlNotReady: "El control de veu no està a punt.",
        contextContract: "El context d'escriptori de la veu no s'ajusta al contracte de control.",
        contextTooLarge: "El context d'escriptori de la veu ha superat el límit de mida.",
        controlDisconnected:
            "El control de veu s'ha desconnectat. Comença una trucada nova per tornar a connectar.",
        invalidControlMessage: "Happy Agent ha enviat un missatge de control de veu no vàlid.",
        controlEarlyData: "El control de veu ha enviat dades abans d'obrir-se.",
        controlMismatch: "El control de veu no correspon a aquesta trucada i finestra.",
        contextStartFailed: "No s'ha pogut iniciar el context d'escriptori de la veu.",
        handshakeRepeated: "El control de veu ha repetit l'encaixada inicial.",
        readinessLost:
            "La veu ha perdut la disponibilitat del proveïdor. Comença una trucada nova per tornar a connectar.",
        transcriptTiming: "La temporització de la transcripció de veu no és vàlida.",
        actionTooEarly:
            "La veu ha demanat una acció d'escriptori abans que el proveïdor estigués a punt.",
        actionUnhandled: "No s'ha pogut gestionar l'acció de veu sol·licitada.",
        connectTimeout:
            "La connexió de veu ha esgotat el temps. Comença una trucada nova per tornar-ho a provar.",
        accountUnavailable:
            "El compte de veu seleccionat no està disponible. Tria un compte activat.",
        agentDisconnected: "Happy Agent s'ha desconnectat abans que comencés la trucada de veu.",
        micDenied: "S'ha denegat l'accés al micròfon.",
        mediaFailed: "No s'ha pogut connectar l'àudio de la veu.",
        contextDoesNotFit: "El context d'escriptori de la veu no cap a la sol·licitud de connexió.",
        responseMismatch:
            "La resposta de la connexió de veu no correspon a aquesta trucada i compte.",
        unsupportedAddress:
            "Happy Agent ha proporcionat una adreça de control de veu no compatible.",
        startFailed: "No s'ha pogut començar la trucada de veu.",
        ended: "La trucada de veu ha finalitzat.",
        notAvailable: "La veu no està disponible en aquest agent.",
        chooseAccount: "Tria un compte de veu per a aquest agent a la configuració de Veu.",
        configureProviderOnAgent:
            "Configura una subscripció a Codex o un proveïdor d'OpenAI API activats en aquest agent per utilitzar la veu.",
        connectFailed: "No s'ha pogut connectar la trucada de veu.",
        buildUnsupported: "Aquesta versió de l'app d'escriptori no admet trucades de GPT-Live.",
        availabilityCheckFailed:
            "No s'ha pogut comprovar la disponibilitat de la veu. Comprova la connexió d'aquest agent.",
        previousNotClosed: "No s'ha pogut confirmar que la trucada de veu anterior s'hagi tancat.",
    },
    task: {
        cloudNoProjects: "Happy Cloud no té projectes ni espais de treball.",
        endedBeforeAcceptance:
            "La connexió ha finalitzat abans de confirmar l'acceptació del missatge.",
        agentNoAnswer: "L'agent no ha respost a temps.",
        archiveForbidden: select("verb", {
            archive:
                "No pots arxivar «{name}». Només ho pot fer qui n'és propietari o el propietari de l'equip.",
            unarchive:
                "No pots desarxivar «{name}». Només ho pot fer qui n'és propietari o el propietari de l'equip.",
        }),
        changedWhileLooking: "La tasca «{name}» ha canviat mentre la miraves. Torna-ho a provar.",
        privateIsFinal: "La tasca «{name}» és privada per sempre un cop ha començat.",
        privacyOwnerOnly:
            "Només qui és propietari de la tasca «{name}» en pot canviar la privadesa.",
        changedWhileRenaming:
            "La tasca «{name}» ha canviat mentre en canviaves el nom. Torna-ho a provar.",
        deleteNotPrivate: "Aquesta tasca no és privada, així que no es pot eliminar.",
        deleteNotPrivateNamed: "La tasca «{name}» no és privada, així que no es pot eliminar.",
        deleteOwnerOnly: "Només qui és propietari d'aquesta tasca la pot eliminar.",
        deleteOwnerOnlyNamed: "Només qui és propietari de la tasca «{name}» la pot eliminar.",
    },
    draft: {
        changed: "L'esborrany ha canviat. Torna-ho a provar.",
        saveFailed: "No s'ha pogut desar l'esborrany. Torna-ho a provar.",
        chiefOfStaffSaving: "L'esborrany de {chief} encara s'està desant. Torna-ho a provar.",
        endedBeforeSave:
            "La connexió ha finalitzat abans de confirmar que s'havia desat l'esborrany.",
    },
    cloudMessages: {
        sessionChanged: "La sessió de Cloud ha canviat.",
        stillConnecting: "El teu compte de Cloud encara s'està connectant.",
        taskNotSaved:
            "No s'ha pogut desar aquesta tasca en aquest dispositiu. Comprova l'espai disponible.",
        notConnected: "Cloud no està connectat.",
        uploadUnfinished: "Un fitxer encara no s'ha acabat de pujar.",
        removedElsewhere: "Missatge eliminat en una altra finestra.",
        discarded: "Missatge descartat.",
        cardChatNotStarted:
            "El servidor no ha iniciat el xat d'aquesta targeta tal com s'ha demanat.",
        stillConnectingShortly:
            "El teu compte de Cloud encara s'està connectant. Torna-ho a provar d'aquí a poc.",
        messageNotSaved:
            "No s'ha pogut desar aquest missatge en aquest dispositiu. Comprova l'espai disponible i torna-ho a provar.",
        messageRefused: "No s'ha acceptat el missatge. Es conserva l'esborrany local.",
        acceptanceUnconfirmed:
            "No s'ha pogut confirmar l'acceptació del missatge. Revisa la conversa abans de tornar-ho a provar.",
        taskNotSavedRetry:
            "No s'ha pogut desar aquesta tasca en aquest dispositiu. Comprova l'espai disponible i torna-ho a provar.",
    },
    activity: {
        subagent: "Subagent",
        retrying: "Reintentant",
        waiting: "Esperant",
        thinking: "Pensant",
        preparingTools: "Preparant eines",
        runningTools: "Executant eines",
        working: "Treballant",
        idle: "Inactiu",
    },
    compatibility: {
        outdated:
            "El Happy Agent d'aquest ordinador és la versió {version}, però aquesta versió de Happy en necessita una de més recent.",
        outdatedMinimum:
            "El Happy Agent d'aquest ordinador és la versió {version}, però aquesta versió de Happy necessita com a mínim la versió {minimum}.",
        compatible: "El servidor de Happy Agent és compatible.",
        checking:
            "La comprovació de compatibilitat del servidor de Happy Agent encara està en curs.",
    },
    calendar: {
        chooseDates: "Tria una data d'inici i una de finalització.",
        endsBeforeStart: "Acaba abans de començar.",
        tooLong: "Un esdeveniment pot durar com a màxim 366 dies.",
        seriesEndsBeforeStart: "La sèrie acaba abans de començar.",
        chooseWeekday: "Tria com a mínim un dia de la setmana.",
        eventUntitled: "un esdeveniment sense títol",
        eventQuoted: "«{title}»",
        deletedFirst: "Algú ha eliminat {event} abans, així que el teu canvi no s'ha desat.",
        changedFirst:
            "Algú ha canviat {event} abans, així que el teu canvi no s'ha desat. Ara se'n mostra aquella versió.",
    },
    vault: {
        nameEmpty: "Posa-hi un nom.",
        nameArtifactSuffix: "Un nom no pot acabar en «.artifact».",
        nameReserved: "Aquest nom està reservat.",
        nameSlash: "Un nom no pot contenir «/» ni «\\».",
        nameControl: "Un nom no pot contenir caràcters de control.",
        nameTooLong: "Aquest nom és massa llarg.",
        fileUnreadable: "No s'ha pogut llegir el fitxer.",
        appVersionUnreadable: "No s'ha pogut llegir aquesta versió de l'app.",
        appFileUnreadable: "No s'ha pogut llegir el fitxer de l'app.",
        rootName: "Caixa forta",
        accessLost:
            "Alguns dels teus canvis en aquest cofre no s’han desat. Es conserven aquí per si hi tornes a tenir accés.",
        versionGone: "Aquesta versió ja no es conserva.",
        skillsUnsupportedRevert:
            "Aquest servidor encara no pot tornar a convertir una carpeta d'habilitats en una de normal.",
        skillsUnsupported:
            "Aquest servidor encara no pot convertir una carpeta en carpeta d'habilitats.",
        nameUsedThat: "Aquest nom ja s'utilitza en aquella carpeta.",
        nameUsedNamedThat: "«{name}» ja s'utilitza en aquella carpeta.",
        folderNotMade: "No s'ha pogut crear la carpeta «{path}».",
        versionNumberGone: "La versió {number} ja no es conserva.",
        nameUsedNamedThis: "«{name}» ja s'utilitza en aquesta carpeta.",
    },
    systemMonitor: {
        unreachable:
            "No s'ha pogut contactar amb la màquina. La connexió es reintenta automàticament.",
    },
    vaultRetention: {
        maxVersions: "Conserva entre 1 i 10.000 versions.",
        maxAge: "Descarta les versions després d'entre 1 i 36.500 dies.",
        keepAll: "Conserva totes les versions entre 0 i 36.500 dies.",
        thinningSteps: "Utilitza com a màxim 8 passos d'aclarida.",
        stepAfter: "Comença cada pas després d'entre 0 i 36.500 dies.",
        stepEvery: "Conserva una versió cada 1 a 3.650 dies.",
        stepOrder: "Cada pas ha de començar més tard que l'anterior.",
        trash: "Conserva la Paperera entre 1 i 3.650 dies.",
    },
    surfaces: {
        noSharedSurfaces:
            "Aquest Happy Agent no té documents, llistes de tasques ni calendaris compartits.",
        cantCreate: select("kind", {
            system_monitor: "Aquest Happy Agent encara no pot crear monitors del sistema.",
            vault: "Aquest Happy Agent encara no pot crear caixes fortes.",
        }),
        noSharedChats: "Aquest Happy Agent encara no pot conservar xats compartits.",
        cantHaveChat: "Això no pot tenir xat.",
        kindCantHaveChat: select("kind", {
            system_monitor: "Aquest monitor del sistema no pot tenir xat.",
            chat: "Aquest xat no pot tenir xat.",
            vault: "Aquesta caixa forta no pot tenir xat.",
            artifact: "Aquest artefacte no pot tenir xat.",
            bot: "Aquest bot no pot tenir xat.",
            task: "Aquesta tasca no pot tenir xat.",
        }),
        connectionClosed: "Aquesta connexió s'ha tancat.",
        chatNotOpened: "No s'ha obert el xat.",
        kindNotMade: select("kind", {
            system_monitor: "No s'ha creat aquest monitor del sistema.",
            chat: "No s'ha creat aquest xat.",
            vault: "No s'ha creat aquesta caixa forta.",
            artifact: "No s'ha creat aquest artefacte.",
            bot: "No s'ha creat aquest bot.",
            task: "No s'ha creat aquesta tasca.",
        }),
    },
    theme: {
        system: "Sistema",
        light: "Clar",
        dark: "Fosc",
    },
    machinePlugins: {
        noSignIn: "Els connectors d'aquesta màquina no tenen inici de sessió.",
        cantInstallVersion: "Aquesta màquina no pot instal·lar aquesta versió.",
        noLongerOffered: "Aquest connector ja no s'ofereix.",
        noServerSwitch:
            "Els connectors d'una màquina no tenen un interruptor per a tot el servidor.",
        noLabel: "Els connectors d'una màquina no tenen etiqueta.",
        noDefaultTools: "Els connectors d'una màquina no tenen eines per defecte.",
    },
    skills: {
        unreadable: "No es pot llegir el seu SKILL.md.",
        invalid: "El seu SKILL.md no és una habilitat vàlida.",
    },
    workspace: {
        cloudNoTerminals: "Happy Cloud no té terminals.",
        fileNotChanged: "{path} ja no és entre els canvis d'aquesta còpia de treball.",
        commandNoArguments: "/{command} no accepta arguments.",
        commandGone: "/{command} ja no està disponible.",
        groupGone: "Aquest grup ja no apareix a la llista.",
        startFailed: "No s'ha pogut començar la conversa.",
        alreadyBeingMade: select("kind", {
            task: "La tasca ja s'està creant.",
            bot: "El bot ja s'està creant.",
        }),
        firstMessageNeeded: "Escriu un primer missatge per crear una tasca.",
        noChiefOfStaff: "Chief of Staff no està disponible en aquest Happy Agent.",
        cannotChooseFolder: "Aquesta finestra no pot triar una carpeta.",
        folderPickerFailed: "No s'ha pogut obrir el selector de carpetes. Torna-ho a provar.",
        githubRepoFormat:
            "Introdueix un repositori de GitHub com a propietari/repositori o un URL de GitHub.",
        dockerImageEmpty: "Indica la imatge de Docker on s'ha d'executar.",
        dockerImageSpaces: "El nom d'una imatge de Docker no pot contenir espais.",
    },
    slashCommands: {
        usage: "Ús de testimonis de la sessió.",
        tasks: "Mostra la llista de tasques de la sessió.",
        agents: "Supervisa els subagents delegats.",
        goal: "Mostra l'objectiu de la sessió.",
        ps: "Llista els terminals en segon pla.",
        abort: "Atura l'execució actual.",
    },
    attachments: {
        maxFiles: "Un missatge pot portar com a màxim {count} fitxers i imatges.",
        changed: "Aquest adjunt ha canviat. Torna'l a adjuntar.",
        cloudChatOnly: "Només es poden adjuntar fitxers en un xat de Happy Cloud que ja existeixi.",
        notAccepted: "El servidor no ha acceptat el fitxer.",
        notSent: "El servidor no ha enviat el fitxer.",
        fileTooLarge:
            "{name} és massa gran per adjuntar-lo. Els fitxers poden ocupar com a màxim 500 MB.",
        photoTooLarge:
            "{name} és massa gran per adjuntar-la. Les fotos poden ocupar com a màxim 50 MB.",
    },
    pictures: {
        botPictureInvalid:
            "La imatge ha de ser PNG, JPEG o WebP, de 8 MiB i 25 megapíxels com a màxim.",
    },
    pluginJobs: {
        ship: "Publicació",
        apps: "Apps mòbils",
        web: "Web i navegació",
        growth: "Creixement",
        githubSummary: "Codi, pull requests, incidències i CI",
        githubNeeds: "GitHub App o testimoni",
        vercelSummary: "Desplegaments, registres i dominis",
        accessToken: "Testimoni d'accés",
        cloudflareSummary: "DNS, Workers i Pages",
        apiToken: "Testimoni d'API",
        kubernetesSummary: "Càrregues de treball, registres i esdeveniments",
        serviceAccountToken: "Testimoni del compte de servei",
        appStoreSummary: "Compilacions, TestFlight i ressenyes",
        teamApiKey: "Clau d'API de l'equip",
        googlePlaySummary: "Llançaments, fitxes i ressenyes",
        serviceAccountKey: "Clau del compte de servei",
        browserUseSummary: "Tasques de navegador allotjades",
        apiKey: "Clau d'API",
        browserbaseSummary: "Sessions de navegador al núvol",
        revenuecatSummary: "Subscripcions i mètriques",
        firecrawlSummary: "Extreu dades i cerca al web",
        grafanaSummary: "Taulers i alertes",
        gitlabSummary: "Codi, merge requests i CI",
        gitlabNeeds: "Inici de sessió de GitLab",
        searchConsoleSummary: "Trànsit de cerca i indexació",
        stripeSummary: "Pagaments i clients",
        telegramSummary: "Un bot a qui l'equip pot escriure",
        botToken: "Testimoni del bot",
        modelsSummary: "Models de molts laboratoris",
        noSignIn: "Sense inici de sessió",
        mcpSummary: "Qualsevol servidor MCP, per la seva adreça",
        serverAddress: "Adreça del servidor",
    },
    cloudProviders: {
        myAccount: "El meu compte",
        providerConnected: "{provider} connectat",
        nameNotSaved: "{done}, però no se n'ha desat el nom",
        codeExpired: "El codi ha caducat",
        signInFailed: "No s'ha pogut iniciar la sessió",
        signInRejected: "{provider} no ha acceptat l'inici de sessió. Torna-ho a provar.",
        alreadyAdded: "Ja s'ha afegit",
        createFailed: "No s'ha pogut crear el proveïdor",
        keyAdded: "S'ha afegit la clau d'API",
        keyAddFailed: "No s'ha pogut afegir la clau",
        accessKeysAdded: "S'han afegit les claus d'accés",
        accessKeysAddFailed: "No s'han pogut afegir les claus",
        claudeConnected: "Claude connectat",
        tokenAddFailed: "No s'ha pogut afegir el testimoni",
        notRemoved: "No s'ha eliminat",
        notRenamed: "No s'ha canviat el nom",
        notReplaced: "No s'ha substituït",
        partlyReplaced: "Substituït parcialment",
        connectionNotChanged: "No s'ha canviat la connexió",
        modelsUnconfirmed: "El servidor no ha confirmat els models del proveïdor.",
        resetUnconfirmed: "Happy Cloud no ha confirmat el reinici. Torna-ho a provar.",
        createdUnnamed: "Happy Cloud no ha indicat quin proveïdor ha creat.",
    },
    availability: {
        reportedError: "Aquest Happy Agent ha informat d'un error.",
        showingLast: "Es mostra el darrer estat confirmat.",
        showingLastReconnecting:
            "Es mostra el darrer estat confirmat mentre es torna a connectar automàticament.",
        unavailable: "Aquest Happy Agent no està disponible.",
        reconnectingAutomatically: "S'està tornant a connectar automàticament.",
        notConnected: "Happy no està connectat a aquest Happy Agent.",
        connecting: "S'està connectant a aquest Happy Agent.",
        reconnecting: "Aquest Happy Agent s'està tornant a connectar.",
        stillConnecting: "Aquest Happy Agent encara s'està connectant.",
        onlineVersion: "Happy Agent {version} està en línia.",
        online: "Happy Agent està en línia.",
        daemonError: "El dimoni de Happy Agent ha informat d'un error.",
        waitingReachable: "S'està esperant que aquest Happy Agent sigui accessible.",
        connectingEllipsis: "S'està connectant a aquest Happy Agent…",
        reconnectingShowingLast:
            "S'està tornant a connectar a aquest Happy Agent. Es mostra el darrer estat confirmat.",
        reconnectAttempt:
            "Happy no està connectat a aquest Happy Agent. L'intent de reconnexió {attempt} és automàtic.",
        notConnectedReconnecting:
            "Happy no està connectat a aquest Happy Agent. S'està tornant a connectar automàticament.",
    },
    availabilityCloud: {
        reportedError: "Happy ha informat d'un error.",
        unavailable: "Happy no està disponible.",
        notConnected: "No estàs connectat a Happy.",
        connecting: "S'està connectant a Happy.",
        reconnecting: "S'està tornant a connectar a Happy.",
        stillConnecting: "Encara s'està connectant a Happy.",
        waitingReachable: "S'està esperant que Happy sigui accessible.",
        connectingEllipsis: "S'està connectant a Happy…",
        reconnectingShowingLast:
            "S'està tornant a connectar a Happy. Es mostra l'últim estat confirmat.",
        reconnectAttempt:
            "No estàs connectat a Happy. L'intent de reconnexió {attempt} és automàtic.",
        notConnectedReconnecting: "No estàs connectat a Happy. S'està reconnectant automàticament.",
    },
    inferenceDiscovery: {
        checkFailed: "No ha superat la comprovació.",
        cloudCantUse: "Happy Cloud encara no ho pot utilitzar.",
        runForbidden:
            "Happy només pot cercar al teu propi ordinador, i el teu rol t'ha de permetre afegir connexions d'IA.",
        runUnavailable: "Aquest ordinador no està connectat, o Happy encara no hi pot cercar.",
        runInterrupted: "S'ha interromput la cerca.",
        runOffline: "Aquest ordinador no s'ha connectat a temps.",
        runRateLimited:
            "Happy ha cercat en aquest ordinador massa sovint. Torna-ho a provar d'aquí a un minut.",
        origin: select("origin", {
            shell_env: "De la configuració del terminal",
            happy_agent: "De Happy Agent",
            codex: "De Codex",
            claude_code: "De Claude Code",
            grok: "De Grok",
            aws: "De la configuració d'AWS",
        }),
        openAiKey: "Clau d'API d'OpenAI",
        anthropicKey: "Clau d'API d'Anthropic",
        grokKey: "Clau d'API de Grok",
        geminiKey: "Clau d'API de Gemini",
        providerKey: "Clau d'API de {provider}",
        subscription: "Subscripció",
        endsIn: "acaba en {last4}",
    },
    refusals: {
        groupUnread: "Happy encara està llegint els espais de treball d'aquest Happy Agent.",
        groupUnlisted: "Aquest projecte o espai de treball ja no apareix a la llista.",
        taskArchived:
            "Aquesta tasca està arxivada. Només qui n'és propietari o un propietari de l'equip la pot recuperar.",
        taskArchivedOpen: "Aquesta tasca s'ha arxivat. Torna-la a obrir per recuperar-la.",
        taskRestoring: "S'està recuperant aquesta tasca…",
        taskArchiving: "S'està arxivant… Aquesta tasca tornarà tan aviat com acabi l'arxivament.",
        agentArchived: "Aquest agent està arxivat. La seva conversa continua aquí per llegir-la.",
        botDisabled: "Les polítiques del servidor ja no et permeten utilitzar aquest bot.",
        surfaceChatOther: "La carpeta d'un xat compartit només conté la conversa d'aquell xat.",
        worktreeCreating: "Aquest espai de treball encara s'està creant.",
        worktreeFailed: "No s'ha pogut crear aquest espai de treball.",
        worktreeRemoving: "Aquest espai de treball s'està eliminant.",
        worktreeRemoved: "Aquest espai de treball s'ha eliminat.",
        worktreeMissing: "La carpeta d'aquest espai de treball ja no és al disc.",
        worktreeNotReady: "Aquest espai de treball no està a punt.",
        projectCloning: "Aquest projecte encara s'està clonant.",
        projectFailed: "No s'ha pogut clonar aquest projecte.",
        projectMissing: "La carpeta d'aquest projecte ja no és al disc.",
        projectNotReady: "Aquest projecte no està a punt.",
    },
    thinking: {
        off: "Desactivat",
        on: "Activat",
        minimal: "Mínim",
        low: "Baix",
        medium: "Mitjà",
        high: "Alt",
        xhigh: "Molt alt",
        max: "Màxim",
        ultra: "Ultra",
        persistent: "Persistent",
    },
    permissions: {
        auto: "Auto",
        fullAccess: "Accés complet",
    },
    fileLink: {
        readOnly:
            "Aquest fitxer pertany a un altre espai de treball, així que s'obre en mode de només lectura.",
        offline: "Happy no està connectat ara mateix, així que no s'ha pogut llegir el fitxer.",
        stillPreparing: "Aquest espai de treball encara s'està preparant.",
        cloudNoWorkspaces: "Happy Cloud no té espais de treball d'on llegir un fitxer.",
        agentMissing: "Aquest agent no existeix en aquest Happy Agent.",
        agentArchived: "Aquest agent s'ha arxivat.",
        workspaceMissing: "Aquest espai de treball no existeix en aquest Happy Agent.",
        workspaceArchived: "Aquest espai de treball s'ha arxivat.",
        workspaceFailed:
            "No s'ha pogut crear aquest espai de treball, així que no té fitxers per mostrar.",
        noSuchFile: "Aquest espai de treball no té aquest fitxer.",
    },
    tunnels: {
        nameEmpty: select("what", {
            route: "Posa un nom al punt d'accés.",
            tunnel: "Posa un nom al túnel.",
        }),
        nameTooLong: "El nom pot tenir com a màxim {max} caràcters.",
        upstreamFormat:
            "Introdueix el destí com a http://host:port o https://host:port, tal com hi arriba la màquina del túnel.",
        upstreamPath: "El destí només és un host i un port, sense camí.",
        hostFormat:
            "Introdueix el host que fan servir els agents com a nom DNS, per exemple grafana.internal, sense esquema ni port.",
        headerName:
            "Introdueix el nom de la capçalera de la credencial, per exemple Authorization.",
        headerPrefix: "El prefix de la capçalera pot tenir com a màxim 32 caràcters.",
        valueLength: "El valor de la credencial té entre 16 i 4.096 caràcters.",
        valueCharacters:
            "El valor de la credencial utilitza caràcters ASCII imprimibles excepte [ i ].",
        noJoinCommand: "Happy Cloud no ha enviat cap ordre per unir-s'hi.",
        revokedOrHidden: "{name}: s'ha revocat o ja no és visible per a tu.",
        alreadyRevoked: "{name}: ja s'havia revocat o ja no és visible per a tu.",
        alreadyRemoved: "{name}: ja s'havia eliminat.",
        endpointNameEmpty: "Posa un nom al punt d'accés.",
        addressFormat:
            "Introdueix l'adreça tal com hi arriba la màquina del túnel, per exemple http://127.0.0.1:11434.",
        keyShort:
            "No es poden fer servir claus de menys de 16 caràcters, perquè Happy no les podria treure de les respostes de manera segura.",
        keyCharacters: "La clau admet fins a 4.096 caràcters ASCII imprimibles, excepte [ i ].",
        noEndpoint: "El servidor no ha indicat quin punt d'accés ha afegit.",
        endpointChanged: "El punt d'accés ha canviat mentrestant. Torna-ho a provar.",
    },
    configChanges: {
        effortNone: "Cap",
        effortMinimal: "Mínim",
        effortLow: "Baix",
        effortMedium: "Mitjà",
        effortHigh: "Alt",
        effortXhigh: "Molt alt",
        effortMax: "Màxim",
        effortUltra: "Ultra",
        effortPersistent: "Persistent",
        speedDefault: "Per defecte",
        speedFast: "Ràpida",
        model: "Model {before} → {after}",
        account: "Compte {before} → {after}",
        accountChanged: "Compte canviat",
        provider: "Selecció de proveïdor canviada: {before} → {after}",
        effort: "Esforç {before} → {after}",
        permissions: "Permisos {before} → {after}",
        speed: "Velocitat {before} → {after}",
    },
    secrets: {
        storeUnavailable: "El magatzem de secrets ja no està disponible.",
        gone: "Aquest secret ja no existeix.",
        noTwoFactor:
            "Aquest secret ja no hi és, o aquest servidor encara no pot generar codis 2FA.",
        codeUnreadable:
            "Happy no ha pogut llegir el codi del servidor. Actualitza Happy i torna-ho a provar.",
        cloudUnavailable: "Happy Cloud no està disponible.",
        storeGone: "El magatzem de secrets ja no està disponible.",
        agentUnavailable: "Aquest Happy Agent no està disponible.",
    },
    upload: {
        empty: "Aquest fitxer està buit.",
        photoTooLarge: "Les fotos poden ocupar com a màxim 50 MB.",
        fileTooLarge: "Els fitxers poden ocupar com a màxim 500 MB.",
        invalidProgress: "El servidor ha retornat un progrés de pujada no vàlid.",
        invalidRange: "El servidor ha retornat un interval de bytes no vàlid.",
        processing: "El servidor encara no ha acabat de processar aquest fitxer.",
        chunkUnacknowledged: "El servidor no ha confirmat el fragment pujat.",
        videoNotUploaded: "Aquest vídeo no s'ha pujat.",
        noPoster:
            "No s'ha pogut crear una previsualització d'aquest vídeo, així que no es pot enviar.",
        invalidPoster: "El servidor ha retornat una miniatura de vídeo no vàlida.",
    },
    chat: {
        attachedImage: "Imatge adjunta",
        notOpen: "Aquesta conversa no està oberta.",
        loadingEarlier: "S'estan carregant missatges anteriors…",
        earlierUnavailable: "Els missatges anteriors no estan disponibles",
        actionNotApplied: "No s'ha aplicat l'acció",
        closedBeforeSent: "La conversa s'ha tancat abans d'enviar això.",
        failureGone: "Aquest error ja no és a la conversa.",
        failureHandled: "Aquest error ja s'ha gestionat.",
        notReady: "La conversa no està a punt.",
        usageUnavailable: "L'ús encara no està disponible.",
    },
    teams: {
        notHeld:
            "Només pots donar o treure el que tens tu, i això donaria o trauria un permís que no tens.",
        notOwner:
            "Només un propietari pot donar o treure la condició de propietari, o convidar-ne un.",
        ownerOnly: "Aquest permís només el tenen els propietaris; no es pot donar a cap equip.",
        unknownPermission: "Aquest servidor ja no té aquest permís.",
        teamCycle: "Això posaria l'equip dins de si mateix, així que no s'ha afegit.",
        tooManyNested: "Aquest equip ja conté el màxim d'equips permès.",
        tooManyTeams: "Aquest servidor ja té el màxim d'equips permès.",
        lastOwner: "Primer el servidor necessita un altre propietari.",
        derivedTeam:
            "Owners, Members, Shared Bots i External Users depenen del mateix servidor: no s'hi pot afegir ni treure ningú, no s'hi pot posar cap equip i no es poden eliminar. Shared Bots i External Users no tenen permisos; les polítiques diuen què poden fer.",
        teamTaken: "Ja existeix un equip amb l'identificador d'aquest nom. Tria un altre nom.",
        noTeamsYet: "Aquest servidor encara no té equips. Arribaran amb la propera actualització.",
        nameEmpty: "Posa un nom a l'equip.",
        nameTooLong: "El nom d'un equip pot tenir com a màxim {max} caràcters.",
        descriptionTooLong: "La descripció d'un equip pot tenir com a màxim {max} caràcters.",
        deletedMeanwhile: "Mentrestant, aquest equip s'ha eliminat.",
    },
    sessions: {
        layoutTabsMax:
            "Una disposició pot tenir com a màxim 64 pestanyes. Tanca'n una per obrir-ne una altra.",
        botGone: "Aquest bot ja no apareix a la llista.",
        threadNotCreated:
            "Pot ser que el fil nou no s'hagi creat: {error} Revisa la llista de tasques abans de tornar-ho a provar.",
        threadNotCreatedNamed:
            "Pot ser que el fil «{name}» no s'hagi creat: {error} Revisa la llista de tasques abans de tornar-ho a provar.",
        threadSetupUnconfirmed:
            "El fil nou s'ha creat, però no se n'ha confirmat la configuració: {error} Revisa la tasca abans de tornar-ho a provar.",
        threadSetupUnconfirmedNamed:
            "El fil «{name}» s'ha creat, però no se n'ha confirmat la configuració: {error} Revisa la tasca abans de tornar-ho a provar.",
        workspaceUnlisted: "L'espai de treball ja no apareix a la llista.",
    },
    messaging: {
        noPermission: "No tens permís per fer això aquí.",
        channelNameTaken: "Ja existeix un canal amb aquest nom.",
        closed: "La missatgeria està tancada aquí.",
        noChannel: "El servidor ha respost sense cap canal.",
        channelNameEmpty: "Posa un nom al canal.",
        pickSomeone: "Tria a qui vols escriure.",
        dmMax: "Un missatge directe pot incloure com a màxim {max} persones.",
        unavailable: "La missatgeria no està disponible aquí.",
        sendFailed: "No s'ha pogut enviar aquest missatge: {reason}",
        editFailed: "No s'ha pogut desar aquesta edició: {reason}",
        deleteFailed: "No s'ha pogut eliminar aquest missatge: {reason}",
        channelClosed: "Aquest canal està tancat aquí.",
        channelUnread: "Aquest canal encara no s'ha llegit.",
        attachmentsMax: "Un missatge pot tenir fins a 10 adjunts.",
        downloadsUnavailable: "Les baixades de fitxers no estan disponibles aquí.",
        fileNotReturned: "El servidor no ha retornat el fitxer.",
        replyDeleted: "El missatge al qual respons s'ha eliminat.",
        forwardFailed: "No s'ha pogut reenviar el missatge: {reason}",
        forwardDeleted: "El missatge s'ha eliminat.",
        forwardUnavailable: "El missatge o el xat de destinació no està disponible.",
        messageUnfinished:
            "Encara s'està escrivint el missatge. Torna-ho a provar quan estigui acabat.",
        replyRefused: "No es pot respondre a aquest missatge.",
        forwardRefused: "Aquest missatge no es pot reenviar.",
        messageUnavailable:
            "Aquest missatge no està disponible. Pot ser que s'hagi eliminat o que no hi tinguis accés.",
        browser: "Navegador",
        someone: "Algú",
    },
    profilePhoto: {
        format: "La foto de perfil ha de ser una imatge PNG, JPEG o WebP.",
        size: "La foto de perfil no pot superar els 8 MiB.",
        pixels: "La foto de perfil no pot superar els 25 megapíxels.",
        sourceSize: "Tria una imatge de 50 MiB com a màxim.",
        sourcePixels: "Tria una imatge de 50 megapíxels com a màxim.",
        unreadable:
            "Happy no ha pogut llegir aquesta imatge. Prova un altre fitxer PNG, JPEG o WebP.",
        changedElsewhere: "Mentrestant, el perfil ha canviat en un altre lloc. Torna-ho a provar.",
        noSavedProfile: "Happy Agent encara no té cap perfil desat teu. Primer desa el nom.",
        agentUnreadable:
            "Happy Agent no ha pogut llegir aquesta imatge. Prova un altre fitxer PNG, JPEG o WebP.",
        removeFailed: "Happy Agent no ha pogut eliminar la foto.",
        offline: "Happy no està connectat ara mateix. Torna-ho a provar quan es torni a connectar.",
    },
    plugins: {
        connectionClosed: "Aquesta connexió de Happy Cloud està tancada.",
        noInstallation: "La resposta del servidor no tenia cap instal·lació.",
        fieldsRefused: "S'han rebutjat alguns camps.",
        noSignInAddress: "El servidor no ha donat cap adreça d'inici de sessió.",
        noPlugins: "Aquest servidor no té connectors.",
    },
    members: {
        noEmail: "Aquest servidor encara no pot enviar correus. Crea un enllaç.",
        inviteClosed: "Aquesta invitació ja s'ha acceptat, revocat o ha caducat.",
        noInvite: "El servidor ha respost sense cap invitació.",
        tooManyInvites:
            "S'han fet massa invitacions fa un moment. Torna-ho a provar d'aquí a un minut.",
        resendTooSoon:
            "El correu s'ha enviat fa menys d'un minut. Torna'l a enviar d'aquí a un minut.",
        tooManyChanges: "Massa canvis fa un moment. Torna-ho a provar d'aquí a un minut.",
    },
    projectAdd: {
        noAnswer:
            "No s'ha pogut afegir «{folder}»: el Happy Agent d'aquesta màquina no ha respost. Torna-ho a provar.",
        unreadable:
            "No s'ha pogut afegir «{folder}»: el Happy Agent d'aquesta màquina ha donat una resposta que Happy no pot llegir.",
        missing: "«{folder}» ja no existeix.",
        notDirectory: "«{folder}» és un fitxer, no una carpeta.",
        inaccessible: "No es pot llegir «{folder}». Comprova'n els permisos i torna-ho a provar.",
        notGit: "«{folder}» no és un repositori de Git. Afegeix una carpeta que contingui un repositori.",
        notTopLevel:
            "«{folder}» és dins d'un repositori de Git. Tria la carpeta de nivell superior del repositori.",
        managedNotReady: "«{folder}» és un espai de treball gestionat que encara no està a punt.",
    },
    genUi: {
        termsUnreadable:
            "No s'ha pogut llegir la sol·licitud de secret de l'agent. Demana-li una targeta nova.",
        noSecretInAnswer: "La resposta del servidor no tenia cap secret.",
        secretUnreadable:
            "Happy no ha pogut llegir aquest secret del servidor. Actualitza Happy i torna-ho a provar.",
        secretGone: "Aquest secret ja no hi és, o no està compartit amb tu.",
        inlineCardsUnsupported:
            "Aquest servidor encara no pot desar targetes integrades. Demana a l'agent una targeta nova.",
        secretUnnamed: "L'agent ha demanat moure un secret, però no ha dit quin.",
        daemonTooOld:
            "El Happy Agent d'aquesta màquina encara no pot desar aquest formulari. Actualitza Happy Agent i torna-ho a provar.",
        noSecretToChange: "No hi ha cap secret per canviar.",
    },
    conversation: {
        formAnswered: "S'ha respost el formulari.",
        compactHint: "Prova d'executar /compact per reparar aquesta sessió.",
        failure: "Error",
        compacting: "S'està compactant el context",
        compacted: "S'ha compactat el context",
    },
    compute: {
        ceilingNeedsLimit:
            "L'operador d'aquest ordinador ha fixat un màxim de {max} agents alhora, així que cal un límit.",
        limitWhole: "El límit és un nombre enter d'agents, 1 o més.",
        limitRange: "El límit és un nombre enter d'agents d'1 a {max}.",
        noInstallCommand: "Happy Cloud no ha enviat cap ordre d'instal·lació.",
        nameEmpty: "Posa un nom a l'ordinador.",
        alreadyDeleted: "{name}: ja s'havia eliminat.",
        cantDelete: "No pots eliminar aquest ordinador.",
    },
    panel: {
        terminalNumbered: "Terminal {number}",
        artifact: "Artefacte",
        newTab: "Pestanya nova",
        browser: "Navegador",
        chatOpenFailed: "No s'ha pogut obrir aquest xat.",
    },
    cloudOnboarding: {
        chiefStartFailed: "Happy no ha pogut iniciar {chief}.",
        serverTimeout: "Happy no ha pogut contactar amb el servidor a temps. Torna-ho a provar.",
        noEmailShareLink: "Aquest servidor no pot enviar correus. Comparteix aquest enllaç.",
        noBrowserSignIn: "Aquest connector no té inici de sessió al navegador en aquest servidor.",
        noBrowserSignInNamed: "{name} no té inici de sessió al navegador en aquest servidor.",
    },
    genUiResult: {
        yourComputer: "el teu ordinador",
        approvedJoining: "S'ha aprovat unir-se a {computer}.",
        deniedJoining: "S'ha denegat unir-se a {computer}.",
        decidingFailed: "No s'ha pogut decidir sobre {computer}.",
        plugin: "Connector",
        secret: "Secret",
        failed: "{title}: ha fallat.",
        setUp: "{title}: configurat.",
        saved: "{title}: desat.",
        cloudClosed: "Aquesta connexió de Happy Cloud està tancada.",
        approvalUnavailable: "Aquesta aprovació no està disponible.",
        answerNotTaken: "No s'ha acceptat la resposta. Demana a l'agent que ho torni a provar.",
    },
    policies: {
        stale: "Algú ha canviat aquesta política mentre l'editaves. Torna-la a carregar i torna a fer el canvi.",
        unavailable: "Les polítiques ja no estan disponibles.",
    },
    bridges: {
        portInvalid: select("port", {
            local: "El port d'aquest ordinador ha de ser un nombre de l'1 al 65535.",
            localZero: "El port d'aquest ordinador ha de ser un nombre del 0 al 65535.",
            workspace: "El port de l'espai de treball ha de ser un nombre de l'1 al 65535.",
            workspaceZero: "El port de l'espai de treball ha de ser un nombre del 0 al 65535.",
        }),
        notAvailable: "Això no està disponible per a aquest espai de treball.",
    },
    payments: {
        subscriptionChanged:
            "Aquesta subscripció ha canviat. Revisa'n els detalls més recents abans de tornar-ho a provar.",
        changeUnconfirmed:
            "Happy no ha pogut confirmar el canvi. Revisa la subscripció abans de tornar-ho a provar.",
        noStripeAddress: "El servidor no ha donat cap adreça de Stripe.",
        topUpInvalid: "Una recàrrega no pot ser d'aquest import.",
        capInvalid: "Un límit és un import, o buit si no n'hi ha cap.",
    },
    files: {
        taskFiles: "Fitxers de la tasca",
        noComputer: "Aquesta conversa no té cap ordinador connectat.",
        isFolder: "{name} és una carpeta.",
        noLongerThere: "{name} ja no hi és.",
        cloudCantSave: "Happy Cloud encara no pot desar fitxers aquí.",
        diffUnavailable: "Les diferències encara no estan disponibles en aquest servidor.",
    },
    sandboxes: {
        noLongerListed: "{name} ja no apareix a la llista.",
    },
    connections: {
        reorderFailed: "No s'han pogut reordenar les connexions: {error}",
    },
    providerCredentials: {
        noProvider: "El servidor ha respost sense cap proveïdor.",
        providerIdTaken: "L'ID {id} ja està en ús, així que no s'ha desat res. Tria un altre ID.",
        providerSavedEarlier:
            "Un intent anterior sí que va desar aquest proveïdor, i ha canviat des d'aleshores. Aquesta vegada no s'ha desat res. Tanca per veure'l a la llista o torna a prémer per afegir un altre proveïdor.",
        providerChanged:
            "Aquest proveïdor ha canviat des que l'has obert, així que no s'ha desat res. El que has escrit continua aquí; si deses ara, substitueix el que hi ha desat.",
        providerKeysChanged:
            "Les claus desades d'aquest proveïdor han canviat des que l'has obert, així que no s'ha desat res. El que has escrit continua aquí; si deses ara, s'eliminen les claus que té ara.",
        providerMoved:
            "Aquest proveïdor ha passat al punt d'accés {endpoint} del túnel {tunnel} després que l'obrissis, així que no s'ha desat res. El que has escrit continua aquí; si deses ara, substitueix aquest canvi.",
        providerMovedUnnamed:
            "Aquest proveïdor ha passat a un punt d'accés d'un túnel després que l'obrissis, així que no s'ha desat res. El que has escrit continua aquí; si deses ara, substitueix aquest canvi.",
        noModelList: "El servidor ha respost sense cap llista de models.",
        serverAnswered: "El servidor ha respost {status}.",
        noDeviceList: "El servidor ha respost sense cap llista de dispositius.",
        customTestFailed: "El servidor de models no ha respost a la petició de prova.",
    },
    serviceTier: {
        fast: "Ràpid",
        ultrafast: "Ultraràpid",
        regular: "Normal",
    },
    agents: {
        deleted: "Agent eliminat",
    },
    formRequests: {
        noLongerWaiting: "Aquesta sol·licitud ja no està esperant.",
        onItsWay: "La resposta s'està enviant.",
        sendFailed: "No s'ha pogut enviar la resposta.",
        unreadable: "Happy ha respost d'una manera que aquesta app no pot llegir.",
    },
    terminal: {
        unavailable: "Els terminals no estan disponibles en aquesta app.",
    },
    shares: {
        cantShare: "No pots compartir això.",
        gone: "Ja no hi és, o no ho pots veure.",
        tooMany: "Ja s'ha compartit amb massa persones.",
    },
    models: {
        loadFailed: "No s'han pogut carregar els models de Happy Agent.",
        connectionClosed: "Aquesta connexió amb Happy Agent està tancada.",
    },
    mediaDocument: {
        unreadable: "No s'ha pogut llegir el document.",
        tooLarge: "Aquest fitxer és massa gran per previsualitzar-lo. Baixa'l per llegir-lo.",
    },
    computerSetup: {
        noCommand: "Happy Cloud no ha enviat cap ordre de configuració.",
        commandExpired: "L'ordre ha caducat.",
        cantAdd: "Aquest servidor no pot afegir ordinadors.",
    },
    devices: {
        unsupported: "Aquest servidor encara no pot mostrar els teus dispositius.",
        unreadable: "No s'han pogut llegir els teus dispositius.",
    },
    subscriptions: {
        unreadable: "Happy no ha pogut llegir les subscripcions.",
        unconfirmed: "Happy no ha pogut confirmar el canvi de subscripció.",
    },
    genUiForms: {
        unreachable: "No s'ha pogut contactar amb el servidor. Torna-ho a provar.",
        sendFailed: "No s'ha pogut enviar. Torna-ho a provar.",
        checkAnswer: "Revisa aquesta resposta.",
        checkMarked: "Revisa les respostes marcades.",
    },
    repositories: {
        credentialForbidden:
            "El teu rol no pot utilitzar aquesta credencial. Tria'n una altra o demana a qui la gestiona a Configuració › Secrets que permeti utilitzar-la al teu rol.",
        changedMeanwhile:
            "Algú acaba de canviar aquest repositori. Torna-hi a mirar i torna-ho a provar.",
        checkoutFailed: "No s'ha pogut obtenir el repositori.",
    },
    computerMonitor: {
        unreachable:
            "No s'ha pogut contactar amb l'ordinador. La connexió es reintenta automàticament.",
        sampleUnreadable:
            "Happy Cloud ha enviat una mostra que aquesta versió de Happy no pot llegir. Es reintenta automàticament.",
    },
    pins: {
        limitReached:
            "Una conversa pot tenir com a màxim {limit} missatges fixats. Primer desfixa'n un.",
    },
    pipelines: {
        versionUnreadable:
            "Aquesta versió està escrita en un format que aquesta app encara no pot llegir.",
        runUnreadable: "Happy Cloud ha respost amb una execució que aquesta app no pot llegir.",
        pipelineUnreadable:
            "Happy Cloud ha respost amb una canalització que aquesta app no pot llegir.",
    },
    experiments: {
        inbox: "Safata d'entrada",
        voice: "Trucades de veu",
        genuiFormsPreview: "Previsualització de formularis GenUI",
    },
    newTabSend: {
        openFailed: "No s'ha pogut obrir la conversa. Torna-ho a provar.",
        gone: "Aquesta conversa ja no existeix.",
        nothingToSend: "No hi ha res per enviar.",
        pickChannel: "Tria un canal.",
        pickSomeone: "Tria algú.",
        messagingUnavailable: "La missatgeria no està disponible en aquest servidor.",
        notSent: "El missatge no s'ha enviat. Torna-ho a provar.",
        tooLong: "El missatge pot tenir com a màxim {max} caràcters.",
    },
    messagingAgent: {
        yourAgent: "El teu agent",
        everyoneInChannel: "Avisa tothom d’aquest canal",
        someone: "Algú",
    },
});
