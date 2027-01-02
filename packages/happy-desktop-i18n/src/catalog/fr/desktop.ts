import { select, translation } from "../../message.js";
import type en from "../en/desktop.js";

export default translation<"fr", typeof en>()({
    agentBroken: {
        askingToStop: "Demande d’arrêt de Happy Agent…",
        stopping: "Arrêt de Happy Agent…",
        starting: "Démarrage de Happy Agent…",
        reconnecting: "Reconnexion…",
        restartFailed:
            "Échec du redémarrage. Copiez les détails ci-dessous pour obtenir de l’aide.",
        restart: "Redémarrer Happy Agent",
        stopNow: "Arrêter maintenant",
        reconnectWhenBack: "Happy se reconnectera au retour de l’agent local.",
        restartExternal: "Redémarrez votre Happy Agent externe pour vous reconnecter.",
        localNotRespondingTitle: "Le Happy Agent local ne répond pas",
        brokenTitle: "Happy est dans un état défaillant",
        diagnosticDetails: "détails de diagnostic",
        notResponding: "Le Happy Agent local ne répond pas.",
    },
    agentSettings: {
        hostInvalid:
            "« {host} » n’est pas un nom d’hôte. Écrivez-le comme example.com ou *.example.com.",
        hostsTooMany: "On peut autoriser au plus {count} hôtes.",
        nameNeeded: "Il faut un nom.",
        textTooLong: "Le texte est trop long pour être conservé. Raccourcissez-le.",
        changedMeanwhile:
            "Une autre personne a modifié ceci pendant que vous l’éditiez. Votre texte est toujours là ; enregistrer de nouveau remplacera le sien.",
        notRenamed: "Impossible de changer le nom. Réessayez.",
    },
    agentUpdate: {
        cameBackLate: "Happy Agent n’a pas redémarré dans la minute qui a suivi son arrêt.",
        cameBackOnVersion: "Happy Agent a redémarré en version {version}, et non {target}.",
        unknownVersion: "inconnue",
    },
    browser: {
        pageCrashed: "Cette page ne répondait plus et a été fermée.",
        noWorkspace: "Le navigateur n’a pas d’espace de travail Happy Agent.",
        updateForWorkspaceBrowser:
            "Mettez à jour Happy pour utiliser le navigateur de l’espace de travail.",
        proxyFailed: "Impossible d’ouvrir le proxy du navigateur de Happy Agent.",
        updateForOwnProfile:
            "Mettez à jour Happy pour ouvrir les liens dans votre propre profil de navigateur.",
        onlyLiveArtifactInline: "Seul un artefact en direct peut s’afficher de façon intégrée.",
        tabNetworkEnded:
            "Le réseau de cet onglet a pris fin et son agent en utilise désormais un autre. Ouvrez un nouvel onglet pour continuer.",
        tabNetworkLost: "Le réseau de cet onglet est introuvable.",
    },
    cloud: {
        signInFailed: "La connexion a échoué.",
        createFailed: "Impossible de créer le serveur.",
        replacementFailed: "Happy n’a pas pu changer de connexion sur ce serveur. Réessayez.",
        accountChanged: "Votre connexion à Happy Cloud a changé. Rouvrez la liste des serveurs.",
        stillSigningIn: "Happy est encore en train de se connecter à ce serveur. Réessayez.",
        signInEnded: "Votre connexion à ce serveur a pris fin.",
        signInToOpen: "Connectez-vous à Happy Cloud pour ouvrir ce serveur.",
        verifyFailed:
            "Happy n’a pas pu vérifier votre compte. Rouvrez la liste des serveurs pour remplacer la connexion enregistrée.",
        nameTaken: "Ce nom est déjà pris.",
        waitlistNotReserved:
            "Impossible de rejoindre la liste d’attente\u00a0: @{name} n’est donc pas encore réservé. Réessayez.",
        versionCantSignIn: "Cette version de Happy ne peut pas se connecter à Happy Cloud.",
        signOutFailed: "Happy n’a pas pu se déconnecter du serveur enregistré ici. Réessayez.",
        signInCancelled: "La connexion a été annulée.",
        notMember: "Ce compte Happy Cloud n’est pas membre de ce serveur.",
    },
    cloudJoin: {
        signInToJoin: "Connectez-vous pour rejoindre le serveur.",
        couldNotAccept: "Happy Cloud n’a pas pu accepter cette invitation.",
        invitationForEmail:
            "Cette invitation est destinée à {email}. Connectez-vous avec cette adresse e-mail pour rejoindre le serveur.",
    },
    cloudSignInNotice: {
        noChiefOfStaff: "Le Happy Agent de cet ordinateur n’exécute pas de Chief of Staff.",
        cantListTeams: "Ce Happy Agent ne peut pas lister les équipes.",
        draftRefused: "{name} n’a pas pu accepter le brouillon.",
    },
    waitlist: {
        readyTitle: "Votre serveur Happy Cloud @{name} est prêt\u00a0!",
        readyBody:
            "Vous n’êtes plus sur la liste d’attente. Cliquez pour terminer la configuration.",
    },
    debug: {
        debuggerFailed: "L’action du débogueur a échoué.",
        profilerFailed: "L’action du profileur a échoué.",
    },
    gptLive: {
        wrongAgent: "Cet appel vocal n’agit que sur le travail de son propre agent.",
        connectionClosed: "Cette connexion Desktop n’est plus ouverte.",
        needsDesktopApp:
            "Les appels vocaux nécessitent l’app de bureau Happy\u00a0; cette fenêtre ne peut pas les passer.",
        notOnCloud:
            "Les appels vocaux ne sont pas encore disponibles sur les serveurs Happy Cloud.",
        agentOffline:
            "Cet agent n’est pas connecté. Les appels fonctionneront à nouveau dès qu’il se reconnectera.",
        agentOfflineNamed:
            "{name} n’est pas connecté. Les appels fonctionneront à nouveau dès qu’il se reconnectera.",
    },
    mediaPreview: {
        fileFallbackName: "le fichier",
    },
    thisComputer: {
        linkBroke: "La liaison entre cet ordinateur et le serveur a été rompue.",
    },
    connection: {
        closed: "Cette connexion Happy Agent est fermée.",
        conversationOpenFailed: "Happy n’a pas pu ouvrir votre conversation.",
        noDailyUsageAgent: "Ce Happy Agent ne conserve pas d’historique d’utilisation quotidienne.",
        noDailyUsageServer: "Ce serveur ne conserve pas d’historique d’utilisation quotidienne.",
        catalogFailed: "Happy n’a pas pu lire le catalogue de modèles de ce Happy Agent.",
        notConnectedOrUpdating:
            "Happy n’est pas connecté à ce Happy Agent pour le moment, ou il est en cours de mise à jour. Réessayez une fois qu’il sera reconnecté.",
        agentUnavailable: "Ce Happy Agent n’est plus disponible.",
        chiefOfStaffArchived: "{chief} est archivé.",
        unreadableAnswer:
            "Le serveur Happy Agent a envoyé une réponse que le client n’a pas pu lire.",
    },
    hostServices: {
        requestFailed: "La requête au service de bureau a échoué ({status}).",
        bridgesMissing: "L’app de bureau n’a pas signalé ses passerelles.",
        bridgesStopped: "L’app de bureau a cessé de signaler ses passerelles.",
    },
    profile: {
        suggestedPhotoFailed: "Impossible de lire la photo suggérée ({status}).",
        emptyProfile:
            "Happy Agent a enregistré un profil vide. Ajoutez un nom et une adresse e-mail, puis réessayez.",
        nameSaveFailed:
            "Impossible d’enregistrer votre nom. Vérifiez votre connexion et réessayez.",
        photoUploadFailed:
            "Votre photo n’a pas pu être envoyée. Vous pourrez l’ajouter plus tard dans les Réglages.",
        enterAuthorName: "Saisissez le nom sous lequel signer le travail.",
        enterGitEmail: "Saisissez l’adresse e-mail utilisée pour les commits Git.",
        nameBeforePhoto: "Enregistrez d’abord votre nom, puis ajoutez une photo.",
        enterName: "Saisissez votre nom.",
    },
    providerClis: {
        couldNotDoThat: "Happy Agent n’a pas pu effectuer cette action.",
    },
    directory: {
        notOnCloud: "Ce serveur n’est pas sur Happy Cloud.",
        signInNotKept: "Happy n’a pas pu enregistrer la connexion à ce serveur sur cet ordinateur.",
        pictureFailed:
            "Impossible de définir l’image du serveur. Vous pourrez la changer plus tard dans les Réglages.",
        connecting: "Connexion à ce Happy Agent.",
        disconnected: "Ce Happy Agent est déconnecté.",
        starting: "Ce Happy Agent démarre.",
        reportedError: "Ce Happy Agent a signalé une erreur.",
        waitingReady: "En attente que ce Happy Agent soit prêt.",
        thisMac: "Ce Mac",
        signInToUse: "Connectez-vous à ce serveur pour l’utiliser.",
        signInStarted: "La connexion à ce serveur a déjà commencé.",
        noConnection: "Ce serveur n’a pas de connexion.",
        signInStopped: "La connexion a été interrompue.",
        noConnectionYet: "Le serveur n’a pas encore de connexion.",
        signInUnfinished: "Happy n’a pas pu terminer la connexion à ce serveur.",
        notMember: "Vous n’êtes pas membre de ce serveur.",
        agentStarting: "Happy Agent démarre.",
        notSetUp: "Happy Agent n’est pas configuré sur cet ordinateur.",
        localDisconnected: "Le Happy Agent local est déconnecté.",
        localConnecting: "Connexion au Happy Agent local.",
        cloudConnecting: "Connexion à Happy.",
        cloudDisconnected: "Happy est déconnecté.",
        cloudStarting: "Happy démarre.",
        cloudReportedError: "Happy a signalé une erreur.",
        cloudWaitingReady: "En attente que Happy soit prêt.",
        cantStoreSignIn:
            "Cet ordinateur ne peut pas stocker votre connexion Happy Cloud de façon sécurisée\u00a0: Happy ne peut donc pas conserver votre place sur la liste d’attente après sa fermeture.",
        openFailed: "Happy n’a pas pu terminer l’ouverture de ce serveur.",
    },
    localSetup: {
        cantReachAgent: "Happy n’a pas pu joindre Happy Agent. Réessayez.",
        accountAddFailed: "Happy n’a pas pu ajouter ce compte. Réessayez.",
        downloadFailed: "Happy n’a pas pu télécharger Happy Agent.",
        startFailed: "Happy n’a pas pu démarrer Happy Agent.",
        setupStateReadFailed: "Happy n’a pas pu lire l’état de la configuration initiale.",
        downloadStateReadFailed: "Happy n’a pas pu lire l’état du téléchargement de Happy Agent.",
        connectionStateReadFailed: "Happy n’a pas pu lire l’état de la connexion à Happy Agent.",
        restartAskFailed: "Happy n’a pas pu demander à Happy Agent de redémarrer.",
        agentChanged: "Le Happy Agent local a changé. Réessayez.",
        firstConversationFailed: "Happy n’a pas pu ouvrir votre première conversation.",
        timedOut: "Délai dépassé après {seconds}\u00a0s",
        cantReachAgentShort: "Impossible de joindre Happy Agent",
        couldNotVerify: "Vérification impossible",
        providerConfigUnreadable:
            "Impossible de lire la configuration de votre fournisseur\u00a0: {error}",
        noModelsEnabled: "Aucun modèle n’est activé",
        signInLookupFailed: "Impossible de rechercher sa connexion\u00a0: {error}",
        signInUnreadable: "Impossible de lire sa connexion",
        signInStartFailed: "Happy n’a pas pu lancer cette connexion.",
        notConnected:
            "Happy n’est pas connecté à Happy Agent pour le moment. Réessayez dans un instant.",
        signInStopped: "La connexion s’est interrompue.",
        updateFailed: "Happy n’a pas pu mettre à jour Happy Agent.",
        setupStartFailed: "Happy n’a pas pu lancer la configuration de Happy Agent.",
        continueFailed: "Happy n’a pas pu poursuivre la configuration.",
        installStartFailed: "Happy n’a pas pu lancer cette installation.",
        stopFailed: "Happy n’a pas pu arrêter cela.",
        setupTokenUnsupported:
            "Cette version de Happy Agent n’accepte pas encore de jeton de configuration. Mettez à jour Happy Agent, puis réessayez.",
        sandboxSetupFailed: "Happy n’a pas pu lancer la configuration du bac à sable.",
        sandboxSkipFailed: "Happy n’a pas pu passer la configuration du bac à sable.",
        daemonUnreachable: "Happy n’a pas pu joindre votre démon Happy Agent.",
        testRequestFailed: "La requête de test a échoué",
        testRequestImpossible:
            "Happy Agent n’a pas pu l’utiliser pour exécuter une requête de test",
        openAiCompatible: "Compatible OpenAI",
    },
    connectionMenu: {
        completionAlways: "Toujours",
        completionFocused: "Quand l’app est active",
        completionNever: "Jamais",
        completionSound: "Son de fin",
        clearNotifications: "Effacer toutes les notifications",
    },
    window: {
        updateCheckFailed: "La recherche de mises à jour a échoué.",
        startingHere: "Démarrage de Happy sur cet ordinateur…",
        addHappy: "Ajouter Happy",
        happyStoppedWorking: "Happy a cessé de fonctionner",
        readingSettings: "Lecture des réglages de l’app de bureau…",
        chiefOfStaffUnavailable: "{chief} n’est pas encore disponible. Réessayez.",
        conversationUnavailable: "La conversation de {name} n’est pas encore disponible.",
    },
    protocol: {
        updating: "Mise à jour de Happy Agent…",
        updateTo: "Mettre à jour vers {version}",
        updateToLatest: "Mettre à jour vers la dernière version",
        external:
            "Ce démon est fourni par un environnement de développement externe\u00a0; mettez-le à jour depuis celui-ci et reconnectez-vous.",
        checkFailed: "Happy n’a pas pu rechercher sa mise à jour\u00a0: {error}",
        installVerified:
            "Installez la mise à jour vérifiée pour vous reconnecter avec le protocole actuel.",
        checking: "Happy recherche automatiquement une mise à jour compatible.",
        title: "Happy Agent n’est pas à jour",
    },
    localOff: {
        setUp: "Configurer cet ordinateur",
        copy: "Configurez Happy Agent pour exécuter des agents sur les fichiers et outils de cet ordinateur. Happy Cloud fonctionne sans lui.",
        connectCloud: "Se connecter à Happy Cloud",
        title: "Happy Agent ne s’exécute pas ici",
    },
    cloudWeb: {
        signInToSee: "Connectez-vous pour le voir ici.",
        openOrSignIn: "Ouvrez-le dans l’app Happy, ou connectez-vous pour le voir ici.",
        openInApp: "Ouvrez-le dans l’app Happy.",
        sharedWithYou: select("kind", {
            space: "Quelqu’un a partagé un Espace avec vous",
            folder: "Quelqu’un a partagé un dossier avec vous",
            agent: "Quelqu’un a partagé un agent avec vous",
            artifact: "Quelqu’un a partagé un artefact avec vous",
            workspace: "Quelqu’un a partagé un espace de travail avec vous",
            project: "Quelqu’un a partagé un projet avec vous",
            quest: "Quelqu’un a partagé une quête avec vous",
            service: "Quelqu’un a partagé un service avec vous",
            surface: "Quelqu’un a partagé quelque chose avec vous",
            vault: "Quelqu’un a partagé un coffre avec vous",
            computer: "Quelqu’un a partagé un ordinateur avec vous",
            repository: "Quelqu’un a partagé un dépôt avec vous",
            user: "Quelqu’un a partagé un profil avec vous",
            channel: "Quelqu’un a partagé un canal avec vous",
            file: "Quelqu’un a partagé un fichier avec vous",
            settings: "Quelqu’un a partagé une page de réglages avec vous",
            message: "Quelqu’un a partagé un message avec vous",
        }),
        inviteInvalid: "Cette invitation n’est pas valide",
        inviteExpired: "Cette invitation a expiré",
        inviteRevoked: "Cette invitation a été révoquée",
        inviteExhausted: "Cette invitation a atteint son nombre maximal d’utilisations",
        inviteAccepted: "Cette invitation a déjà été acceptée",
        askForNew: "Demandez-en une nouvelle à la personne qui vous l’a envoyée.",
        invited: "Vous avez reçu une invitation",
        joinNamed: "Rejoindre {name}",
        openingNow: "Ouverture en cours…",
        expires: "Expire le {date}.",
        openToJoin: "Ouvrez-la dans l’app Happy pour rejoindre le serveur.",
        signedInJoin:
            "Connexion effectuée. Rejoignez le serveur pour commencer à travailler avec votre équipe.",
        signInToJoin: "Connectez-vous avec votre compte Happy pour rejoindre le serveur.",
    },
    webLink: {
        noun: select("kind", {
            space: "un Espace",
            folder: "un dossier",
            agent: "un agent",
            artifact: "un artefact",
            workspace: "un espace de travail",
            project: "un projet",
            quest: "une quête",
            service: "un service",
            surface: "une page",
            vault: "un coffre",
            user: "un profil",
            channel: "un canal",
            computer: "un ordinateur",
            repository: "un dépôt",
            file: "un fichier",
            settings: "une page de réglages",
            message: "un message",
        }),
    },
    network: {
        offlineTitle: "Vous êtes hors ligne",
        offlineRetrying:
            "Vous êtes hors ligne. Happy se reconnectera dès le retour de votre connexion.",
        offlineOnce: "Vous êtes hors ligne. Connectez-vous à Internet et réessayez.",
        noInternetTitle: "Aucune connexion Internet",
        noInternetRetrying:
            "Votre réseau n’est pas connecté à Internet. Si votre Wi‑Fi demande une connexion, connectez-vous et Happy se reconnectera.",
        noInternetOnce:
            "Votre réseau n’est pas connecté à Internet. Si votre Wi‑Fi demande une connexion, connectez-vous et réessayez.",
        blockedTitle: "Votre réseau bloque Happy",
        blocked:
            "Votre réseau bloque {target}. Essayez un autre réseau ou désactivez votre VPN ou proxy.",
        cantConnectTitle: "Impossible de se connecter à {target}",
        cantConnectRetrying:
            "Happy n’a pas pu se connecter à {target}. Vérifiez votre connexion Internet. Happy continue d’essayer.",
        cantConnectOnce:
            "Happy n’a pas pu se connecter à {target}. Vérifiez votre connexion Internet et réessayez.",
    },
    handbook: {
        versionWithoutText: "Le serveur a renvoyé une version du manuel sans son texte.",
        folderExists: "Il existe déjà un dossier nommé «\u00a0{name}\u00a0» ici.",
        folderExistsUnnamed: "Il existe déjà un dossier portant ce nom ici.",
        folderNameSlash: "Un nom de dossier ne peut pas contenir «\u00a0/\u00a0».",
        folderDepth:
            "Les dossiers s’imbriquent sur {depth} niveaux au maximum, et un dossier ne peut pas être déplacé dans lui-même.",
        folderGone: "Ce dossier n’existe plus.",
        privateSecurity:
            "Une page privée ne peut pas être un document de sécurité, et un document de sécurité ne peut pas être déplacé dans votre dossier privé.",
        securityRemoveNeeds:
            "Pour retirer un document de sécurité, il faut l’autorisation de modifier les documents de sécurité.",
        securityToggleNeeds:
            "Pour faire d’une page un document de sécurité ou lui retirer ce statut, il faut l’autorisation de modifier les documents de sécurité.",
        crossesPrivacy:
            "Les pages privées restent privées\u00a0: rien ne passe entre votre dossier privé et le manuel de l’équipe.",
        privateRoot: "Votre dossier privé ne peut être ni renommé, ni déplacé, ni supprimé.",
        kilobytes: "{size}\u00a0Ko",
        alwaysBudget:
            "Les éléments toujours en contexte occuperaient {size}, plus que les {limit} accordés à chaque agent. Désactivez d’abord «\u00a0Toujours en contexte\u00a0» pour un élément.",
        alwaysBudgetUnknown:
            "Les éléments toujours en contexte occuperaient plus que les {limit} accordés à chaque agent. Désactivez d’abord «\u00a0Toujours en contexte\u00a0» pour un élément.",
        securityBudget:
            "Les documents de sécurité occuperaient {size}, plus que les {limit} que lit le vérificateur Auto. Raccourcissez-en un, ou désactivez d’abord «\u00a0Document de sécurité\u00a0» pour l’un d’eux.",
        securityBudgetUnknown:
            "Les documents de sécurité occuperaient plus que les {limit} que lit le vérificateur Auto. Raccourcissez-en un, ou désactivez d’abord «\u00a0Document de sécurité\u00a0» pour l’un d’eux.",
        closed: "Le manuel est fermé.",
        cantAdd: "Vous ne pouvez pas ajouter de contenu au manuel.",
        cantChange: "Vous ne pouvez pas modifier le manuel.",
        cantRemove: "Vous ne pouvez pas retirer de pages du manuel.",
    },
    composer: {
        quoteWaitSent: "Attendez que ce message soit envoyé",
        quoteVoiceDraft: "Un brouillon vocal est envoyé sans citations",
        quoteMax: "Un message peut contenir au plus {count} citations",
    },
    cloudInvite: {
        invalidLink:
            "Ce lien d’invitation n’est pas valide. Vérifiez le lien ou demandez une nouvelle invitation.",
        signedOut:
            "Votre connexion à Happy Cloud a pris fin. Connectez-vous à Happy Cloud, puis réessayez.",
        notListed: "Happy Cloud ne répertorie pas {server} pour ce compte.",
    },
    space: {
        fileLoadFailed: "Impossible de charger {path} depuis cet Espace.",
        fileIncomplete: "Le fichier {path} est incomplet.",
        memoryPermissionNotSaved: "Le serveur n’a pas enregistré l’autorisation de mémoire.",
        invalidSpace: "Le serveur a renvoyé un Espace non valide.",
    },
    artifactLabels: {
        outsideChat: "Hors conversation",
        aBot: "Un bot",
        aTask: "Une tâche",
        aProject: "Un projet",
        aWorkspace: "Un espace de travail",
        projectWorkspace: "{project} / espace de travail",
        aConversation: "Une conversation",
        elsewhere: "Ailleurs",
        anAgent: "Un agent",
        you: "Vous",
        aPerson: "Une personne",
        someone: "Quelqu’un",
        markdown: "Markdown",
        webPage: "Page web",
        image: "Image",
        imageSeries: "Série d’images",
        video: "Vidéo",
        model: "Modèle 3D",
        file: "Fichier",
        document: "Document",
        todoList: "Liste de tâches",
        calendar: "Calendrier",
        genUi: "Gen UI",
        artifact: "Artefact",
    },
    artifact: {
        fileUnreadable: "Impossible de lire le fichier de l’artefact.",
        changedWhileDeciding:
            "Cet artefact a changé pendant que vous décidiez. Consultez sa dernière version, puis supprimez-le à nouveau.",
        renameConflict: "Quelqu’un l’a modifié entre-temps. Renommez-le à nouveau.",
    },
    general: {
        answerUnreadable: "Impossible de lire la réponse du serveur.",
        agentNoLongerConnected: "Ce Happy Agent n’est plus connecté.",
        notAvailableHere: "Non disponible ici.",
        networkFailed:
            "Happy n’a pas pu se connecter. Vérifiez votre connexion Internet et réessayez.",
        openAiCompatible: "Compatible OpenAI",
    },
    form: {
        checkMarked: "Vérifiez les réponses signalées.",
        noLongerAnswerable: "Il n’est plus possible de répondre à ce formulaire.",
    },
    mobileSetup: {
        readFailed: "Happy n’a pas pu lire la configuration de Happy Mobile.",
        pairingSaved:
            "Votre association est enregistrée. Le contrôle à distance reprendra dès que cet ordinateur sera en ligne.",
        localAgentUnreachable:
            "Happy ne parvient pas à joindre le Happy Agent local. Reconnectez-vous et réessayez.",
    },
    video: {
        megabytes: "{size}\u00a0Mo",
        tooLarge:
            "Cette vidéo dépasse {limit} et n’a pas pu être réduite pour tenir dans la limite.",
        openTimeout: "L’ouverture de la vidéo a pris trop de temps.",
        stalled: "La vidéo ne progresse plus.",
        compressTimeout: "La réduction de la vidéo a pris trop de temps.",
    },
    calls: {
        noSession: "Le serveur a répondu sans session.",
        closed: "Les appels ne sont plus possibles ici.",
        turnedOff: "Les appels vocaux sont désactivés sur ce serveur.",
        noCall: "Le serveur a répondu sans appel.",
        callGone: "Cet appel n’existe plus.",
        noRecording: "Le serveur n’a pas renvoyé l’enregistrement.",
        ended: "Cet appel est terminé.",
        notInCall: "Vous ne participez plus à cet appel.",
        unavailable: "Ce serveur ne propose pas d’appels.",
        archived: "Ce canal est archivé\u00a0: il ne peut donc pas accueillir d’appels.",
    },
    cloudChat: {
        noAnotherServer: "La conversation de ce serveur ne peut pas créer un autre serveur.",
        unreachable: "Happy Cloud est injoignable pour le moment.",
        themeSystem: "Système",
        themeLight: "Clair",
        themeDark: "Sombre",
        sendFailed: "Happy n’a pas pu envoyer cela dans la conversation.",
        readFailed: "Impossible de lire la conversation.",
        answerNotSent: "Votre réponse n’a pas été envoyée.",
        questionClosed: "Cette question n’est plus ouverte.",
        answerRefused: "Cette conversation n’accepte pas cette réponse.",
        answerTooLong:
            "C’est plus que ce que cette conversation accepte. Essayez une réponse plus courte.",
        completeFailed: "Impossible de terminer la conversation.",
        notReady: "La conversation n’est pas prête à être terminée.",
        themePicked: "Thème choisi\u00a0: {theme}",
    },
    voice: {
        needsSignIn:
            "Ce compte vocal doit être reconnecté. Connectez-vous sur Happy Agent, puis lancez un nouvel appel.",
        apiKeyRejected:
            "OpenAI n’a pas accepté la clé API de ce compte. Mettez à jour la clé sur Happy Agent, puis lancez un nouvel appel.",
        forbidden:
            "Ce compte n’est pas autorisé à utiliser la voix. Choisissez un autre compte dans Réglages › Voix.",
        planUnsupported:
            "Le forfait de ce compte n’inclut pas la voix. Choisissez un autre compte dans Réglages › Voix.",
        usageExhausted:
            "Ce compte a épuisé son quota vocal. Réessayez plus tard, ou choisissez un autre compte dans Réglages › Voix.",
        setupTimeout:
            "La configuration de la voix a pris trop de temps. Lancez un nouvel appel pour réessayer.",
        readinessTimeout:
            "La voix n’était pas prête à temps. Lancez un nouvel appel pour réessayer.",
        connectionLost:
            "La connexion vocale a été interrompue. Lancez un nouvel appel pour vous reconnecter.",
        controlLost:
            "Happy Agent a perdu le contact avec cette fenêtre. Lancez un nouvel appel pour vous reconnecter.",
        agentRestarted:
            "Happy Agent a redémarré, ce qui a mis fin à l’appel. Lancez un nouvel appel dès qu’il sera de retour.",
        connectAgent: "Connectez-vous à Happy Agent pour utiliser GPT-Live.",
        agentNotReady: "Happy Agent n’est pas prêt pour un appel vocal.",
        noDesktopControl:
            "Ce Happy Agent ne prend pas en charge le contrôle du bureau par GPT-Live.",
        apiKeyAccount: "{name} · Clé API OpenAI",
        subscriptionAccount: "{name} · Abonnement Codex",
        configureProvider:
            "Configurez un abonnement Codex ou un fournisseur d’API OpenAI activé pour utiliser GPT-Live.",
        availabilityFailed: "Impossible de vérifier la disponibilité de GPT-Live.",
        micReleaseTimeout: "Le micro n’a pas pu être libéré à temps.",
        micRevokeFailed: "Impossible de révoquer l’autorisation précédente du micro.",
        micReleaseFailed: "Impossible de libérer le micro.",
        callFailed: "L’appel vocal a échoué. Lancez un nouvel appel pour vous reconnecter.",
        agentEndedWhileStopping:
            "Happy Agent a mis fin à l’appel en s’arrêtant. Lancez un nouvel appel dès qu’il sera de retour.",
        closeUnreachable: "La commande de fermeture vocale n’a pas pu joindre Happy Agent.",
        closeUnconfirmed:
            "La connexion vocale s’est terminée avant que sa fermeture ne soit confirmée.",
        closeMismatch: "La réponse de fermeture vocale ne correspondait pas à cette fenêtre.",
        controlNotReady: "Le contrôle vocal n’est pas prêt.",
        contextContract:
            "Le contexte de bureau de la voix ne correspondait pas au contrat de contrôle.",
        contextTooLarge: "Le contexte de bureau de la voix a dépassé sa taille maximale.",
        controlDisconnected:
            "Le contrôle vocal s’est déconnecté. Lancez un nouvel appel pour vous reconnecter.",
        invalidControlMessage: "Happy Agent a envoyé un message de contrôle vocal non valide.",
        controlEarlyData: "Le contrôle vocal a envoyé des données avant son ouverture.",
        controlMismatch: "Le contrôle vocal ne correspondait pas à cet appel et à cette fenêtre.",
        contextStartFailed: "Le contexte de bureau de la voix n’a pas pu démarrer.",
        handshakeRepeated: "Le contrôle vocal a répété sa négociation initiale.",
        readinessLost:
            "La voix a perdu la disponibilité du fournisseur. Lancez un nouvel appel pour vous reconnecter.",
        transcriptTiming: "La synchronisation de la transcription vocale n’était pas valide.",
        actionTooEarly:
            "La voix a demandé une action sur le bureau avant que le fournisseur ne soit prêt.",
        actionUnhandled: "L’action vocale demandée n’a pas pu être traitée.",
        connectTimeout:
            "Le délai de connexion vocale a expiré. Lancez un nouvel appel pour réessayer.",
        accountUnavailable:
            "Le compte vocal sélectionné n’est pas disponible. Choisissez un compte activé.",
        agentDisconnected: "Happy Agent s’est déconnecté avant le début de l’appel vocal.",
        micDenied: "L’accès au micro a été refusé.",
        mediaFailed: "Le flux audio n’a pas pu se connecter.",
        contextDoesNotFit:
            "Le contexte de bureau de la voix ne tenait pas dans la requête de connexion.",
        responseMismatch:
            "La réponse de connexion vocale ne correspondait pas à cet appel et à ce compte.",
        unsupportedAddress:
            "Happy Agent a fourni une adresse de contrôle vocal non prise en charge.",
        startFailed: "L’appel vocal n’a pas pu démarrer.",
        ended: "L’appel vocal est terminé.",
        notAvailable: "La voix n’est pas disponible pour cet agent.",
        chooseAccount: "Choisissez un compte vocal pour cet agent dans les réglages Voix.",
        configureProviderOnAgent:
            "Configurez un abonnement Codex ou un fournisseur d’API OpenAI activé sur cet agent pour utiliser la voix.",
        connectFailed: "L’appel vocal n’a pas pu se connecter.",
        buildUnsupported: "Cette version de bureau ne prend pas en charge les appels GPT-Live.",
        availabilityCheckFailed:
            "Impossible de vérifier la disponibilité de la voix. Vérifiez la connexion de cet agent.",
        previousNotClosed: "Impossible de confirmer la fermeture de l’appel vocal précédent.",
    },
    task: {
        cloudNoProjects: "Happy Cloud n’a ni projets ni espaces de travail.",
        endedBeforeAcceptance:
            "La connexion a pris fin avant que l’acceptation du message ne soit confirmée.",
        agentNoAnswer: "L’agent n’a pas répondu à temps.",
        archiveForbidden: select("verb", {
            archive:
                "Vous ne pouvez pas archiver «\u00a0{name}\u00a0». Seules la personne propriétaire de la tâche et les propriétaires de l’équipe peuvent le faire.",
            unarchive:
                "Vous ne pouvez pas désarchiver «\u00a0{name}\u00a0». Seules la personne propriétaire de la tâche et les propriétaires de l’équipe peuvent le faire.",
        }),
        changedWhileLooking:
            "La tâche «\u00a0{name}\u00a0» a changé pendant que vous la consultiez. Réessayez.",
        privateIsFinal:
            "Une fois lancée, la tâche «\u00a0{name}\u00a0» reste privée définitivement.",
        privacyOwnerOnly:
            "Seule la personne propriétaire de la tâche «\u00a0{name}\u00a0» peut modifier sa confidentialité.",
        changedWhileRenaming:
            "La tâche «\u00a0{name}\u00a0» a changé pendant que vous la renommiez. Réessayez.",
        deleteNotPrivate:
            "Cette tâche n’est pas privée\u00a0: elle ne peut donc pas être supprimée.",
        deleteNotPrivateNamed:
            "La tâche «\u00a0{name}\u00a0» n’est pas privée\u00a0: elle ne peut donc pas être supprimée.",
        deleteOwnerOnly: "Seule la personne propriétaire de cette tâche peut la supprimer.",
        deleteOwnerOnlyNamed:
            "Seule la personne propriétaire de la tâche «\u00a0{name}\u00a0» peut la supprimer.",
    },
    draft: {
        changed: "Le brouillon a changé. Réessayez.",
        saveFailed: "Impossible d’enregistrer le brouillon. Réessayez.",
        chiefOfStaffSaving:
            "Le brouillon de {chief} est encore en cours d’enregistrement. Réessayez.",
        endedBeforeSave:
            "La connexion a pris fin avant que l’enregistrement du brouillon ne soit confirmé.",
    },
    cloudMessages: {
        sessionChanged: "La session Cloud a changé.",
        stillConnecting: "Votre compte Cloud est encore en cours de connexion.",
        taskNotSaved:
            "Impossible d’enregistrer cette tâche sur cet appareil. Vérifiez l’espace de stockage disponible.",
        notConnected: "Cloud n’est pas connecté.",
        uploadUnfinished: "Un fichier n’a pas fini d’être envoyé.",
        removedElsewhere: "Message supprimé dans une autre fenêtre.",
        discarded: "Message abandonné.",
        cardChatNotStarted:
            "Le serveur n’a pas démarré la conversation de cette carte comme demandé.",
        stillConnectingShortly:
            "Votre compte Cloud est encore en cours de connexion. Réessayez dans un instant.",
        messageNotSaved:
            "Impossible d’enregistrer ce message sur cet appareil. Vérifiez l’espace de stockage disponible et réessayez.",
        messageRefused: "Le message n’a pas été accepté. Votre brouillon local est conservé.",
        acceptanceUnconfirmed:
            "Impossible de confirmer l’acceptation du message. Vérifiez la conversation avant de réessayer.",
        taskNotSavedRetry:
            "Impossible d’enregistrer cette tâche sur cet appareil. Vérifiez l’espace de stockage disponible et réessayez.",
    },
    activity: {
        subagent: "Sous-agent",
        retrying: "Nouvelle tentative",
        waiting: "En attente",
        thinking: "Réflexion",
        preparingTools: "Préparation des outils",
        runningTools: "Exécution des outils",
        working: "Travail en cours",
        idle: "Inactif",
    },
    compatibility: {
        outdated:
            "Happy Agent est en version {version} sur cette machine, mais cette version de Happy en exige une plus récente.",
        outdatedMinimum:
            "Happy Agent est en version {version} sur cette machine, mais cette version de Happy nécessite au moins la version {minimum}.",
        compatible: "Le serveur Happy Agent est compatible.",
        checking: "La vérification de compatibilité du serveur Happy Agent est toujours en cours.",
    },
    calendar: {
        chooseDates: "Choisissez une date de début et une date de fin.",
        endsBeforeStart: "La fin est antérieure au début.",
        tooLong: "Un événement peut durer au plus 366 jours.",
        seriesEndsBeforeStart: "La série se termine avant de commencer.",
        chooseWeekday: "Choisissez au moins un jour de la semaine.",
        eventUntitled: "un événement sans titre",
        eventQuoted: "«\u00a0{title}\u00a0»",
        deletedFirst:
            "Quelqu’un a supprimé {event} avant vous\u00a0: votre modification n’a donc pas été enregistrée.",
        changedFirst:
            "Quelqu’un a modifié {event} avant vous\u00a0: votre modification n’a donc pas été enregistrée. C’est sa version qui s’affiche maintenant.",
    },
    vault: {
        nameEmpty: "Donnez-lui un nom.",
        nameArtifactSuffix: "Un nom ne peut pas se terminer par «\u00a0.artifact\u00a0».",
        nameReserved: "Ce nom est réservé.",
        nameSlash: "Un nom ne peut pas contenir «\u00a0/\u00a0» ni «\u00a0\\\u00a0».",
        nameControl: "Un nom ne peut pas contenir de caractères de contrôle.",
        nameTooLong: "Ce nom est trop long.",
        fileUnreadable: "Impossible de lire le fichier.",
        appVersionUnreadable: "Impossible de lire cette version de l’app.",
        appFileUnreadable: "Impossible de lire le fichier de l’app.",
        rootName: "Coffre",
        accessLost:
            "Certaines de vos modifications dans ce coffre n’ont pas été enregistrées. Elles sont conservées ici au cas où vous retrouveriez l’accès.",
        versionGone: "Cette version n’est plus conservée.",
        skillsUnsupportedRevert:
            "Ce serveur ne peut pas encore retransformer un dossier de compétences en dossier ordinaire.",
        skillsUnsupported:
            "Ce serveur ne peut pas encore transformer un dossier en dossier de compétences.",
        nameUsedThat: "Ce nom est déjà utilisé dans ce dossier.",
        nameUsedNamedThat: "«\u00a0{name}\u00a0» est déjà utilisé dans ce dossier.",
        folderNotMade: "Impossible de créer le dossier «\u00a0{path}\u00a0».",
        versionNumberGone: "La version {number} n’est plus conservée.",
        nameUsedNamedThis: "«\u00a0{name}\u00a0» est déjà utilisé dans ce dossier.",
    },
    systemMonitor: {
        unreachable:
            "Impossible de joindre la machine. La connexion sera retentée automatiquement.",
    },
    vaultRetention: {
        maxVersions: "Conservez entre 1 et 10\u00a0000 versions.",
        maxAge: "Supprimez les versions au bout de 1 à 36\u00a0500 jours.",
        keepAll: "Conservez chaque version pendant 0 à 36\u00a0500 jours.",
        thinningSteps: "Utilisez au plus 8 étapes d’espacement.",
        stepAfter: "Commencez chaque étape au bout de 0 à 36\u00a0500 jours.",
        stepEvery: "Conservez une version tous les 1 à 3\u00a0650 jours.",
        stepOrder: "Chaque étape doit commencer après la précédente.",
        trash: "Conservez la Corbeille pendant 1 à 3\u00a0650 jours.",
    },
    surfaces: {
        noSharedSurfaces:
            "Ce Happy Agent n’a ni documents, ni listes de tâches, ni calendriers partagés.",
        cantCreate: select("kind", {
            system_monitor: "Ce Happy Agent ne peut pas encore créer de moniteurs système.",
            vault: "Ce Happy Agent ne peut pas encore créer de coffres.",
        }),
        noSharedChats: "Ce Happy Agent ne peut pas encore conserver de conversations partagées.",
        cantHaveChat: "Cet élément ne peut pas avoir de conversation.",
        kindCantHaveChat: select("kind", {
            system_monitor: "Ce moniteur système ne peut pas avoir de conversation.",
            chat: "Cette conversation ne peut pas avoir de conversation.",
            vault: "Ce coffre ne peut pas avoir de conversation.",
            artifact: "Cet artefact ne peut pas avoir de conversation.",
            bot: "Ce bot ne peut pas avoir de conversation.",
            task: "Cette tâche ne peut pas avoir de conversation.",
        }),
        connectionClosed: "Cette connexion a été fermée.",
        chatNotOpened: "La conversation n’a pas été ouverte.",
        kindNotMade: select("kind", {
            system_monitor: "Ce moniteur système n’a pas été créé.",
            chat: "Cette conversation n’a pas été créée.",
            vault: "Ce coffre n’a pas été créé.",
            artifact: "Cet artefact n’a pas été créé.",
            bot: "Ce bot n’a pas été créé.",
            task: "Cette tâche n’a pas été créée.",
        }),
    },
    theme: {
        system: "Système",
        light: "Clair",
        dark: "Sombre",
    },
    machinePlugins: {
        noSignIn: "Les plug-ins de cette machine n’ont pas de connexion.",
        cantInstallVersion: "Cette machine ne peut pas installer cette version.",
        noLongerOffered: "Ce plug-in n’est plus proposé.",
        noServerSwitch:
            "Les plug-ins d’une machine n’ont pas d’interrupteur à l’échelle du serveur.",
        noLabel: "Les plug-ins d’une machine n’ont pas de libellé.",
        noDefaultTools: "Les plug-ins d’une machine n’ont pas d’outils par défaut.",
    },
    skills: {
        unreadable: "Impossible de lire son fichier SKILL.md.",
        invalid: "Son fichier SKILL.md n’est pas une compétence valide.",
    },
    workspace: {
        cloudNoTerminals: "Happy Cloud n’a pas de terminaux.",
        fileNotChanged: "{path} ne fait plus partie des modifications de cette copie de travail.",
        commandNoArguments: "/{command} n’accepte pas d’arguments.",
        commandGone: "/{command} n’est plus disponible.",
        groupGone: "Ce groupe n’est plus répertorié.",
        startFailed: "Impossible de démarrer la conversation.",
        alreadyBeingMade: select("kind", {
            task: "La tâche est déjà en cours de création.",
            bot: "Le bot est déjà en cours de création.",
        }),
        firstMessageNeeded: "Écrivez un premier message pour créer une tâche.",
        noChiefOfStaff: "Chief of Staff n’est pas disponible sur ce Happy Agent.",
        cannotChooseFolder: "Cette fenêtre ne peut pas choisir de dossier.",
        folderPickerFailed: "Impossible d’ouvrir le sélecteur de dossier. Réessayez.",
        githubRepoFormat:
            "Saisissez un dépôt GitHub sous la forme propriétaire/dépôt ou une URL GitHub.",
        dockerImageEmpty: "Indiquez l’image Docker à utiliser.",
        dockerImageSpaces: "Un nom d’image Docker ne peut pas contenir d’espaces.",
    },
    slashCommands: {
        usage: "Utilisation des jetons de la session.",
        tasks: "Afficher la liste des tâches de la session.",
        agents: "Surveiller les sous-agents délégués.",
        goal: "Afficher l’objectif de la session.",
        ps: "Lister les terminaux en arrière-plan.",
        abort: "Arrêter l’exécution en cours.",
    },
    attachments: {
        maxFiles: "Un message peut contenir au plus {count} fichiers et images.",
        changed: "Cette pièce jointe a changé. Joignez-la à nouveau.",
        cloudChatOnly:
            "Les fichiers ne peuvent être joints que dans une conversation Happy Cloud déjà existante.",
        notAccepted: "Le serveur n’a pas accepté le fichier.",
        notSent: "Le serveur n’a pas envoyé le fichier.",
        fileTooLarge:
            "{name} est trop volumineux pour être joint. Les fichiers peuvent faire au plus 500\u00a0Mo.",
        photoTooLarge:
            "{name} est trop volumineux pour être joint. Les photos peuvent faire au plus 50\u00a0Mo.",
    },
    pictures: {
        botPictureInvalid:
            "L’image doit être au format PNG, JPEG ou WebP, et ne pas dépasser 8\u00a0Mio ni 25 mégapixels.",
    },
    pluginJobs: {
        ship: "Livrer",
        apps: "Apps mobiles",
        web: "Web et navigation",
        growth: "Croissance",
        githubSummary: "Code, pull requests, tickets et CI",
        githubNeeds: "GitHub App ou jeton",
        vercelSummary: "Déploiements, journaux et domaines",
        accessToken: "Jeton d’accès",
        cloudflareSummary: "DNS, Workers et Pages",
        apiToken: "Jeton d’API",
        kubernetesSummary: "Charges de travail, journaux et événements",
        serviceAccountToken: "Jeton de compte de service",
        appStoreSummary: "Builds, TestFlight et avis",
        teamApiKey: "Clé API d’équipe",
        googlePlaySummary: "Versions, fiches et avis",
        serviceAccountKey: "Clé de compte de service",
        browserUseSummary: "Tâches de navigateur hébergées",
        apiKey: "Clé API",
        browserbaseSummary: "Sessions de navigateur dans le cloud",
        revenuecatSummary: "Abonnements et statistiques",
        firecrawlSummary: "Extraire et rechercher sur le web",
        grafanaSummary: "Tableaux de bord et alertes",
        gitlabSummary: "Code, merge requests et CI",
        gitlabNeeds: "Connexion GitLab",
        searchConsoleSummary: "Trafic de recherche et indexation",
        stripeSummary: "Paiements et clients",
        telegramSummary: "Un bot auquel votre équipe peut écrire",
        botToken: "Jeton de bot",
        modelsSummary: "Des modèles de nombreux laboratoires",
        noSignIn: "Aucune connexion",
        mcpSummary: "N’importe quel serveur MCP, par son adresse",
        serverAddress: "Adresse du serveur",
    },
    cloudProviders: {
        myAccount: "Mon compte",
        providerConnected: "{provider} connecté",
        nameNotSaved: "{done}, mais son nom n’a pas été enregistré",
        codeExpired: "Code expiré",
        signInFailed: "Échec de la connexion",
        signInRejected: "{provider} n’a pas accepté la connexion. Réessayez.",
        alreadyAdded: "Déjà ajouté",
        createFailed: "Impossible de créer le fournisseur",
        keyAdded: "Clé API ajoutée",
        keyAddFailed: "Impossible d’ajouter la clé",
        accessKeysAdded: "Clés d’accès ajoutées",
        accessKeysAddFailed: "Impossible d’ajouter les clés",
        claudeConnected: "Claude connecté",
        tokenAddFailed: "Impossible d’ajouter le jeton",
        notRemoved: "Non retiré",
        notRenamed: "Non renommé",
        notReplaced: "Non remplacé",
        partlyReplaced: "Partiellement remplacé",
        connectionNotChanged: "Connexion inchangée",
        modelsUnconfirmed: "Le serveur n’a pas confirmé les modèles du fournisseur.",
        resetUnconfirmed: "Happy Cloud n’a pas confirmé le reset. Réessayez.",
        createdUnnamed: "Happy Cloud n’a pas indiqué quel fournisseur il a créé.",
    },
    availability: {
        reportedError: "Ce Happy Agent a signalé une erreur.",
        showingLast: "Affichage du dernier état confirmé.",
        showingLastReconnecting:
            "Affichage du dernier état confirmé pendant la reconnexion automatique.",
        unavailable: "Ce Happy Agent n’est pas disponible.",
        reconnectingAutomatically: "Reconnexion automatique.",
        notConnected: "Happy n’est pas connecté à ce Happy Agent.",
        connecting: "Connexion à ce Happy Agent.",
        reconnecting: "Ce Happy Agent se reconnecte.",
        stillConnecting: "Ce Happy Agent est encore en cours de connexion.",
        onlineVersion: "Happy Agent {version} est en ligne.",
        online: "Happy Agent est en ligne.",
        daemonError: "Le démon Happy Agent a signalé une erreur.",
        waitingReachable: "En attente que ce Happy Agent soit joignable.",
        connectingEllipsis: "Connexion à ce Happy Agent…",
        reconnectingShowingLast:
            "Reconnexion à ce Happy Agent. Affichage du dernier état confirmé.",
        reconnectAttempt:
            "Happy n’est pas connecté à ce Happy Agent. La tentative de reconnexion {attempt} est automatique.",
        notConnectedReconnecting:
            "Happy n’est pas connecté à ce Happy Agent. Reconnexion automatique.",
    },
    availabilityCloud: {
        reportedError: "Happy a signalé une erreur.",
        unavailable: "Happy n’est pas disponible.",
        notConnected: "Vous n’êtes pas connecté à Happy.",
        connecting: "Connexion à Happy.",
        reconnecting: "Reconnexion à Happy.",
        stillConnecting: "Connexion à Happy toujours en cours.",
        waitingReachable: "En attente que Happy soit joignable.",
        connectingEllipsis: "Connexion à Happy…",
        reconnectingShowingLast: "Reconnexion à Happy. Affichage du dernier état confirmé.",
        reconnectAttempt:
            "Vous n’êtes pas connecté à Happy. La tentative de reconnexion {attempt} est automatique.",
        notConnectedReconnecting: "Vous n’êtes pas connecté à Happy. Reconnexion automatique.",
    },
    inferenceDiscovery: {
        checkFailed: "La vérification a échoué.",
        cloudCantUse: "Happy Cloud ne peut pas encore l’utiliser.",
        runForbidden:
            "Happy ne peut chercher que sur votre propre ordinateur, et votre rôle doit vous permettre d’ajouter des connexions d’IA.",
        runUnavailable:
            "Cet ordinateur n’est pas connecté, ou Happy ne peut pas encore y chercher.",
        runInterrupted: "La recherche a été interrompue.",
        runOffline: "Cet ordinateur ne s’est pas connecté à temps.",
        runRateLimited:
            "Happy a cherché trop souvent sur cet ordinateur. Réessayez dans une minute.",
        origin: select("origin", {
            shell_env: "Depuis la configuration de votre terminal",
            happy_agent: "Depuis Happy Agent",
            codex: "Depuis Codex",
            claude_code: "Depuis Claude Code",
            grok: "Depuis Grok",
            aws: "Depuis vos réglages AWS",
        }),
        openAiKey: "Clé API OpenAI",
        anthropicKey: "Clé API Anthropic",
        grokKey: "Clé API Grok",
        geminiKey: "Clé API Gemini",
        providerKey: "Clé API {provider}",
        subscription: "Abonnement",
        endsIn: "se termine par {last4}",
    },
    refusals: {
        groupUnread: "Happy est encore en train de lire les espaces de travail de ce Happy Agent.",
        groupUnlisted: "Ce projet ou cet espace de travail n’est plus répertorié.",
        taskArchived:
            "Cette tâche est archivée. Seules la personne propriétaire de la tâche et les propriétaires de l’équipe peuvent la restaurer.",
        taskArchivedOpen: "Cette tâche a été archivée. Ouvrez-la à nouveau pour la restaurer.",
        taskRestoring: "Restauration de cette tâche…",
        taskArchiving: "Archivage en cours… Cette tâche reviendra dès la fin de l’archivage.",
        agentArchived: "Cet agent est archivé. Sa conversation reste lisible ici.",
        botDisabled: "Les règles du serveur ne vous permettent plus d’utiliser ce bot.",
        surfaceChatOther:
            "Le dossier d’une conversation partagée ne contient que la conversation de celle-ci.",
        worktreeCreating: "Cet espace de travail est encore en cours de création.",
        worktreeFailed: "Impossible de créer cet espace de travail.",
        worktreeRemoving: "Cet espace de travail est en cours de suppression.",
        worktreeRemoved: "Cet espace de travail a été supprimé.",
        worktreeMissing: "Le dossier de cet espace de travail n’est plus sur le disque.",
        worktreeNotReady: "Cet espace de travail n’est pas prêt.",
        projectCloning: "Ce projet est encore en cours de clonage.",
        projectFailed: "Impossible de cloner ce projet.",
        projectMissing: "Le dossier de ce projet n’est plus sur le disque.",
        projectNotReady: "Ce projet n’est pas prêt.",
    },
    thinking: {
        off: "Désactivé",
        on: "Activé",
        minimal: "Minimal",
        low: "Faible",
        medium: "Moyen",
        high: "Élevé",
        xhigh: "Très élevé",
        max: "Maximum",
        ultra: "Ultra",
        persistent: "Persistant",
    },
    permissions: {
        auto: "Auto",
        fullAccess: "Accès complet",
    },
    fileLink: {
        readOnly:
            "Ce fichier appartient à un autre espace de travail\u00a0: il s’ouvre donc en lecture seule.",
        offline:
            "Happy n’est pas connecté pour le moment\u00a0: le fichier n’a donc pas pu être lu.",
        stillPreparing: "Cet espace de travail est encore en cours de préparation.",
        cloudNoWorkspaces: "Happy Cloud n’a pas d’espace de travail où lire un fichier.",
        agentMissing: "Cet agent n’existe pas sur ce Happy Agent.",
        agentArchived: "Cet agent a été archivé.",
        workspaceMissing: "Cet espace de travail n’existe pas sur ce Happy Agent.",
        workspaceArchived: "Cet espace de travail a été archivé.",
        workspaceFailed:
            "Cet espace de travail n’a pas pu être créé\u00a0: il n’a donc aucun fichier à afficher.",
        noSuchFile: "Cet espace de travail ne contient pas ce fichier.",
    },
    tunnels: {
        nameEmpty: select("what", {
            route: "Donnez un nom au point de terminaison.",
            tunnel: "Donnez un nom au tunnel.",
        }),
        nameTooLong: "Limitez le nom à {max} caractères.",
        upstreamFormat:
            "Saisissez la destination sous la forme http://host:port ou https://host:port, telle que la machine du tunnel la joint.",
        upstreamPath: "La destination se compose uniquement d’un hôte et d’un port, sans chemin.",
        hostFormat:
            "Saisissez l’hôte utilisé par les agents sous forme de nom DNS, comme grafana.internal, sans schéma ni port.",
        headerName: "Saisissez le nom de l’en-tête des identifiants, comme Authorization.",
        headerPrefix: "Limitez le préfixe de l’en-tête à 32 caractères.",
        valueLength: "La valeur des identifiants doit comporter de 16 à 4\u00a0096 caractères.",
        valueCharacters:
            "La valeur des identifiants utilise des caractères ASCII imprimables, à l’exception de [ et ].",
        noJoinCommand: "Happy Cloud n’a pas envoyé la commande pour rejoindre le tunnel.",
        revokedOrHidden: "{name} a été révoqué, ou ne vous est plus visible.",
        alreadyRevoked: "{name} a déjà été révoqué, ou ne vous est plus visible.",
        alreadyRemoved: "{name} a déjà été retiré.",
        endpointNameEmpty: "Donnez un nom au point de terminaison.",
        addressFormat:
            "Saisissez l’adresse telle que la machine du tunnel la joint, par exemple http://127.0.0.1:11434.",
        keyShort:
            "Les clés de moins de 16 caractères ne peuvent pas être utilisées, car Happy ne pourrait pas les retirer des réponses de façon sûre.",
        keyCharacters: "La clé compte au plus 4 096 caractères ASCII imprimables, hors [ et ].",
        noEndpoint: "Le serveur n’a pas indiqué quel point de terminaison il a ajouté.",
        endpointChanged: "Le point de terminaison a été modifié entre-temps. Réessayez.",
    },
    configChanges: {
        effortNone: "Aucun",
        effortMinimal: "Minimal",
        effortLow: "Faible",
        effortMedium: "Moyen",
        effortHigh: "Élevé",
        effortXhigh: "Très élevé",
        effortMax: "Maximum",
        effortUltra: "Ultra",
        effortPersistent: "Persistant",
        speedDefault: "Par défaut",
        speedFast: "Rapide",
        model: "Modèle {before} → {after}",
        account: "Compte {before} → {after}",
        accountChanged: "Compte modifié",
        provider: "Choix du fournisseur modifié\u00a0: {before} → {after}",
        effort: "Effort {before} → {after}",
        permissions: "Autorisations {before} → {after}",
        speed: "Vitesse {before} → {after}",
    },
    secrets: {
        storeUnavailable: "Le stockage des secrets n’est plus disponible.",
        gone: "Ce secret n’existe plus.",
        noTwoFactor:
            "Ce secret n’existe plus, ou ce serveur ne peut pas encore générer de codes 2FA.",
        codeUnreadable:
            "Happy n’a pas pu lire le code envoyé par le serveur. Mettez à jour Happy et réessayez.",
        cloudUnavailable: "Happy Cloud n’est pas disponible.",
        storeGone: "Le stockage des secrets n’est plus disponible.",
        agentUnavailable: "Ce Happy Agent n’est pas disponible.",
    },
    upload: {
        empty: "Ce fichier est vide.",
        photoTooLarge: "Les photos peuvent faire au plus 50\u00a0Mo.",
        fileTooLarge: "Les fichiers peuvent faire au plus 500\u00a0Mo.",
        invalidProgress: "Le serveur a renvoyé une progression d’envoi non valide.",
        invalidRange: "Le serveur a renvoyé une plage d’octets non valide.",
        processing: "Le serveur n’a pas fini de traiter ce fichier.",
        chunkUnacknowledged: "Le serveur n’a pas accusé réception du fragment envoyé.",
        videoNotUploaded: "Cette vidéo n’a pas été envoyée.",
        noPoster:
            "Impossible de créer un aperçu de cette vidéo\u00a0: elle ne peut donc pas être envoyée.",
        invalidPoster: "Le serveur a renvoyé une image d’aperçu de vidéo non valide.",
    },
    chat: {
        attachedImage: "Image jointe",
        notOpen: "Cette conversation n’est pas ouverte.",
        loadingEarlier: "Chargement des messages précédents…",
        earlierUnavailable: "Messages précédents indisponibles",
        actionNotApplied: "Action non appliquée",
        closedBeforeSent: "La conversation s’est fermée avant l’envoi.",
        failureGone: "Cet échec ne figure plus dans la conversation.",
        failureHandled: "Cet échec a déjà été traité.",
        notReady: "La conversation n’est pas prête.",
        usageUnavailable: "L’utilisation n’est pas encore disponible.",
    },
    teams: {
        notHeld:
            "Vous ne pouvez accorder ou retirer que ce que vous détenez vous-même, et cette action accorderait ou retirerait une autorisation que vous ne détenez pas.",
        notOwner:
            "Seuls les propriétaires peuvent accorder ou retirer le statut de propriétaire, ou inviter une personne propriétaire.",
        ownerOnly:
            "Seuls les propriétaires détiennent cette autorisation\u00a0; elle ne peut être accordée à aucune équipe.",
        unknownPermission: "Cette autorisation n’existe plus sur ce serveur.",
        teamCycle:
            "Cela placerait l’équipe à l’intérieur d’elle-même\u00a0: elle n’a donc pas été ajoutée.",
        tooManyNested: "Cette équipe contient déjà le nombre maximal d’équipes.",
        tooManyTeams: "Ce serveur compte déjà le nombre maximal d’équipes.",
        lastOwner: "Le serveur doit d’abord avoir une autre personne propriétaire.",
        derivedTeam:
            "Propriétaires, Membres, Bots partagés et Personnes externes suivent le serveur lui-même\u00a0: personne n’y est ajouté ni retiré, aucune équipe n’y est placée, et elles ne peuvent pas être supprimées. Bots partagés et Personnes externes ne détiennent aucune autorisation\u00a0; ce sont les règles qui définissent ce qu’ils peuvent faire.",
        teamTaken:
            "Une équipe avec l’identifiant correspondant à ce nom existe déjà. Choisissez un autre nom.",
        noTeamsYet:
            "Ce serveur n’a pas encore d’équipes. Elles arriveront avec sa prochaine mise à jour.",
        nameEmpty: "Donnez un nom à l’équipe.",
        nameTooLong: "Le nom d’une équipe comporte au plus {max} caractères.",
        descriptionTooLong: "La description d’une équipe comporte au plus {max} caractères.",
        deletedMeanwhile: "Cette équipe a été supprimée entre-temps.",
    },
    sessions: {
        layoutTabsMax:
            "Une disposition comporte au plus 64 onglets. Fermez-en un pour en ouvrir un autre.",
        botGone: "Ce bot n’est plus répertorié.",
        threadNotCreated:
            "Le nouveau fil n’a peut-être pas été créé\u00a0: {error} Vérifiez la liste des tâches avant de réessayer.",
        threadNotCreatedNamed:
            "«\u00a0{name}\u00a0» n’a peut-être pas été créé\u00a0: {error} Vérifiez la liste des tâches avant de réessayer.",
        threadSetupUnconfirmed:
            "Le nouveau fil a été créé, mais sa configuration n’a pas été confirmée\u00a0: {error} Vérifiez la tâche avant de réessayer.",
        threadSetupUnconfirmedNamed:
            "«\u00a0{name}\u00a0» a été créé, mais sa configuration n’a pas été confirmée\u00a0: {error} Vérifiez la tâche avant de réessayer.",
        workspaceUnlisted: "L’espace de travail n’est plus répertorié.",
    },
    messaging: {
        noPermission: "Vous n’avez pas l’autorisation de faire cela ici.",
        channelNameTaken: "Un canal portant ce nom existe déjà.",
        closed: "La messagerie est fermée ici.",
        noChannel: "Le serveur a répondu sans canal.",
        channelNameEmpty: "Donnez un nom au canal.",
        pickSomeone: "Choisissez une personne à qui écrire.",
        dmMax: "Un message direct réunit au plus {max} personnes.",
        unavailable: "La messagerie n’est pas disponible ici.",
        sendFailed: "Impossible d’envoyer ce message\u00a0: {reason}",
        editFailed: "Impossible d’enregistrer cette modification\u00a0: {reason}",
        deleteFailed: "Impossible de supprimer ce message\u00a0: {reason}",
        channelClosed: "Ce canal est fermé ici.",
        channelUnread: "Ce canal n’a pas encore été lu.",
        attachmentsMax: "Un message peut contenir jusqu’à 10 pièces jointes.",
        downloadsUnavailable: "Le téléchargement de fichiers n’est pas disponible ici.",
        fileNotReturned: "Le serveur n’a pas renvoyé le fichier.",
        replyDeleted: "Le message auquel vous répondez a été supprimé.",
        forwardFailed: "Impossible de transférer le message\u00a0: {reason}",
        forwardDeleted: "Le message a été supprimé.",
        forwardUnavailable: "Le message ou la discussion de destination n’est pas disponible.",
        messageUnfinished:
            "Le message est encore en cours de rédaction. Réessayez une fois qu’il est terminé.",
        replyRefused: "Il n’est pas possible de répondre à ce message.",
        forwardRefused: "Ce message ne peut pas être transféré.",
        messageUnavailable:
            "Ce message n’est pas disponible. Il a peut-être été supprimé, ou vous n’y avez peut-être pas accès.",
        browser: "Navigateur",
        someone: "Quelqu’un",
    },
    profilePhoto: {
        format: "La photo de profil doit être une image PNG, JPEG ou WebP.",
        size: "La photo de profil ne doit pas dépasser 8\u00a0Mio.",
        pixels: "La photo de profil ne doit pas dépasser 25 mégapixels.",
        sourceSize: "Choisissez une image de 50\u00a0Mio maximum.",
        sourcePixels: "Choisissez une image de 50 mégapixels maximum.",
        unreadable:
            "Happy n’a pas pu lire cette image. Essayez un autre fichier PNG, JPEG ou WebP.",
        changedElsewhere: "Le profil a été modifié ailleurs entre-temps. Réessayez.",
        noSavedProfile:
            "Happy Agent n’a pas encore de profil enregistré pour vous. Enregistrez d’abord votre nom.",
        agentUnreadable:
            "Happy Agent n’a pas pu lire cette image. Essayez un autre fichier PNG, JPEG ou WebP.",
        removeFailed: "Happy Agent n’a pas pu supprimer la photo.",
        offline:
            "Happy n’est pas connecté pour le moment. Réessayez une fois la connexion rétablie.",
    },
    plugins: {
        connectionClosed: "Cette connexion Happy Cloud est fermée.",
        noInstallation: "La réponse du serveur ne contenait aucune installation.",
        fieldsRefused: "Certains champs ont été refusés.",
        noSignInAddress: "Le serveur n’a fourni aucune adresse de connexion.",
        noPlugins: "Ce serveur n’a pas de plug-ins.",
    },
    members: {
        noEmail: "Ce serveur ne peut pas encore envoyer d’e-mails. Créez plutôt un lien.",
        inviteClosed: "Cette invitation a déjà été acceptée, révoquée ou a expiré.",
        noInvite: "Le serveur a répondu sans invitation.",
        tooManyInvites: "Trop d’invitations viennent d’être créées. Réessayez dans une minute.",
        resendTooSoon:
            "Son e-mail est parti il y a moins d’une minute. Renvoyez-le dans une minute.",
        tooManyChanges: "Trop de modifications à l’instant. Réessayez dans une minute.",
    },
    projectAdd: {
        noAnswer:
            "Impossible d’ajouter «\u00a0{folder}\u00a0»\u00a0: le Happy Agent de cette machine n’a pas répondu. Réessayez.",
        unreadable:
            "Impossible d’ajouter «\u00a0{folder}\u00a0»\u00a0: le Happy Agent de cette machine a envoyé une réponse que Happy n’a pas pu lire.",
        missing: "«\u00a0{folder}\u00a0» n’existe plus.",
        notDirectory: "«\u00a0{folder}\u00a0» est un fichier, pas un dossier.",
        inaccessible:
            "Impossible de lire «\u00a0{folder}\u00a0». Vérifiez ses autorisations et réessayez.",
        notGit: "«\u00a0{folder}\u00a0» n’est pas un dépôt Git. Ajoutez un dossier contenant un dépôt.",
        notTopLevel:
            "«\u00a0{folder}\u00a0» se trouve dans un dépôt Git. Choisissez plutôt le dossier racine du dépôt.",
        managedNotReady:
            "«\u00a0{folder}\u00a0» est un espace de travail géré qui n’est pas encore prêt.",
    },
    genUi: {
        termsUnreadable:
            "Impossible de lire la demande de secret de l’agent. Demandez-lui une nouvelle carte.",
        noSecretInAnswer: "La réponse du serveur ne contenait aucun secret.",
        secretUnreadable:
            "Happy n’a pas pu lire ce secret depuis le serveur. Mettez à jour Happy et réessayez.",
        secretGone: "Ce secret n’existe plus, ou il n’est pas partagé avec vous.",
        inlineCardsUnsupported:
            "Ce serveur ne peut pas encore enregistrer de cartes intégrées. Demandez une nouvelle carte à l’agent.",
        secretUnnamed: "L’agent a demandé à déplacer un secret sans préciser lequel.",
        daemonTooOld:
            "Le Happy Agent de cette machine ne peut pas encore enregistrer ce formulaire. Mettez à jour Happy Agent et réessayez.",
        noSecretToChange: "Il n’y a aucun secret à modifier.",
    },
    conversation: {
        formAnswered: "Formulaire rempli.",
        compactHint: "Essayez d’exécuter /compact pour rétablir cette session.",
        failure: "Échec",
        compacting: "Compactage du contexte",
        compacted: "Contexte compacté",
    },
    compute: {
        ceilingNeedsLimit:
            "La personne qui gère cet ordinateur a fixé un plafond de {max} agents simultanés\u00a0: une limite est donc nécessaire.",
        limitWhole: "La limite est un nombre entier d’agents, 1 ou plus.",
        limitRange: "La limite est un nombre entier d’agents compris entre 1 et {max}.",
        noInstallCommand: "Happy Cloud n’a pas envoyé de commande d’installation.",
        nameEmpty: "Donnez un nom à l’ordinateur.",
        alreadyDeleted: "{name} a déjà été supprimé.",
        cantDelete: "Vous ne pouvez pas supprimer cet ordinateur.",
    },
    panel: {
        terminalNumbered: "Terminal {number}",
        artifact: "Artefact",
        newTab: "Nouvel onglet",
        browser: "Navigateur",
        chatOpenFailed: "Impossible d’ouvrir cette conversation.",
    },
    cloudOnboarding: {
        chiefStartFailed: "Happy n’a pas pu démarrer {chief}.",
        serverTimeout: "Happy n’a pas pu joindre le serveur à temps. Réessayez.",
        noEmailShareLink: "Ce serveur ne peut pas envoyer d’e-mails. Partagez plutôt ce lien.",
        noBrowserSignIn:
            "Ce plug-in ne propose pas de connexion dans le navigateur sur ce serveur.",
        noBrowserSignInNamed:
            "{name} ne propose pas de connexion dans le navigateur sur ce serveur.",
    },
    genUiResult: {
        yourComputer: "votre ordinateur",
        approvedJoining: "Accès à {computer} approuvé.",
        deniedJoining: "Accès à {computer} refusé.",
        decidingFailed: "La décision concernant {computer} a échoué.",
        plugin: "Plug-in",
        secret: "Secret",
        failed: "Échec de {title}.",
        setUp: "{title} est configuré.",
        saved: "{title} est enregistré.",
        cloudClosed: "Cette connexion Happy Cloud est fermée.",
        approvalUnavailable: "Cette approbation n’est pas disponible.",
        answerNotTaken:
            "Votre réponse n’a pas été prise en compte. Demandez à l’agent de réessayer.",
    },
    policies: {
        stale: "Quelqu’un a modifié cette règle pendant que vous la modifiiez. Rechargez-la, puis refaites votre modification.",
        unavailable: "Les règles ne sont plus disponibles.",
    },
    bridges: {
        portInvalid: select("port", {
            local: "Le port sur cet ordinateur doit être un nombre compris entre 1 et 65535.",
            localZero: "Le port sur cet ordinateur doit être un nombre compris entre 0 et 65535.",
            workspace:
                "Le port de l’espace de travail doit être un nombre compris entre 1 et 65535.",
            workspaceZero:
                "Le port de l’espace de travail doit être un nombre compris entre 0 et 65535.",
        }),
        notAvailable: "Cette fonction n’est pas disponible pour cet espace de travail.",
    },
    payments: {
        subscriptionChanged:
            "Cet abonnement a changé. Consultez les derniers détails avant de réessayer.",
        changeUnconfirmed:
            "Happy n’a pas pu confirmer la modification. Vérifiez l’abonnement avant de réessayer.",
        noStripeAddress: "Le serveur n’a fourni aucune adresse Stripe.",
        topUpInvalid: "Une recharge ne peut pas avoir ce montant.",
        capInvalid: "Un plafond est un montant, ou vide pour aucun.",
    },
    files: {
        taskFiles: "Fichiers de la tâche",
        noComputer: "Aucun ordinateur n’est rattaché à cette conversation.",
        isFolder: "{name} est un dossier.",
        noLongerThere: "{name} n’est plus là.",
        cloudCantSave: "Happy Cloud ne peut pas encore enregistrer de fichiers ici.",
        diffUnavailable: "Le diff n’est pas encore disponible sur ce serveur.",
    },
    sandboxes: {
        noLongerListed: "{name} n’est plus répertorié.",
    },
    connections: {
        reorderFailed: "Impossible de réorganiser les connexions\u00a0: {error}",
    },
    providerCredentials: {
        noProvider: "Le serveur a répondu sans fournisseur.",
        providerIdTaken:
            "L’ID {id} est déjà pris : rien n’a été enregistré. Choisissez un autre ID.",
        providerSavedEarlier:
            "Un essai précédent a bien enregistré ce fournisseur, et il a changé depuis. Rien n’a été enregistré cette fois. Fermez pour le voir dans la liste, ou appuyez de nouveau pour ajouter un autre fournisseur.",
        providerChanged:
            "Ce fournisseur a changé depuis que vous l’avez ouvert : rien n’a été enregistré. Votre saisie est toujours là ; si vous enregistrez maintenant, elle remplace ce qui est stocké.",
        providerKeysChanged:
            "Les clés enregistrées de ce fournisseur ont changé depuis que vous l’avez ouvert : rien n’a été enregistré. Votre saisie est toujours là ; si vous enregistrez maintenant, ses clés actuelles sont supprimées.",
        providerMoved:
            "Ce fournisseur est passé au point de terminaison {endpoint} du tunnel {tunnel} après que vous l’avez ouvert : rien n’a été enregistré. Votre saisie est toujours là ; si vous enregistrez maintenant, elle remplace ce changement.",
        providerMovedUnnamed:
            "Ce fournisseur est passé à un point de terminaison de tunnel après que vous l’avez ouvert : rien n’a été enregistré. Votre saisie est toujours là ; si vous enregistrez maintenant, elle remplace ce changement.",
        noModelList: "Le serveur a répondu sans liste de modèles.",
        serverAnswered: "Le serveur a répondu {status}.",
        noDeviceList: "Le serveur a répondu sans liste d’appareils.",
        customTestFailed: "Le serveur de modèles n’a pas répondu à la requête de test.",
    },
    serviceTier: {
        fast: "Rapide",
        ultrafast: "Ultra-rapide",
        regular: "Standard",
    },
    agents: {
        deleted: "Agent supprimé",
    },
    formRequests: {
        noLongerWaiting: "Cette demande n’est plus en attente.",
        onItsWay: "Votre réponse est en cours d’envoi.",
        sendFailed: "Votre réponse n’a pas pu être envoyée.",
        unreadable: "Happy a répondu d’une manière que cette app ne peut pas lire.",
    },
    terminal: {
        unavailable: "Les terminaux ne sont pas disponibles dans cette app.",
    },
    shares: {
        cantShare: "Vous ne pouvez pas partager cet élément.",
        gone: "Cet élément n’existe plus, ou vous ne pouvez pas le voir.",
        tooMany: "Cet élément a déjà été partagé avec trop de personnes.",
    },
    models: {
        loadFailed: "Impossible de charger les modèles de Happy Agent.",
        connectionClosed: "Cette connexion Happy Agent est fermée.",
    },
    mediaDocument: {
        unreadable: "Impossible de lire le document.",
        tooLarge:
            "Ce fichier est trop volumineux pour être prévisualisé. Téléchargez-le pour le lire.",
    },
    computerSetup: {
        noCommand: "Happy Cloud n’a pas envoyé de commande de configuration.",
        commandExpired: "La commande a expiré.",
        cantAdd: "Ce serveur ne peut pas ajouter d’ordinateurs.",
    },
    devices: {
        unsupported: "Ce serveur ne peut pas encore lister vos appareils.",
        unreadable: "Impossible de lire vos appareils.",
    },
    subscriptions: {
        unreadable: "Happy n’a pas pu lire les abonnements.",
        unconfirmed: "Happy n’a pas pu confirmer la modification de l’abonnement.",
    },
    genUiForms: {
        unreachable: "Impossible de joindre le serveur. Réessayez.",
        sendFailed: "Envoi impossible. Réessayez.",
        checkAnswer: "Vérifiez cette réponse.",
        checkMarked: "Vérifiez les réponses signalées.",
    },
    repositories: {
        credentialForbidden:
            "Votre rôle ne peut pas utiliser ces identifiants. Choisissez-en d’autres, ou demandez à la personne qui les gère dans Réglages › Secrets d’autoriser votre rôle à les utiliser.",
        changedMeanwhile:
            "Quelqu’un vient de modifier ce dépôt. Vérifiez à nouveau, puis réessayez.",
        checkoutFailed: "Impossible d’extraire le dépôt.",
    },
    computerMonitor: {
        unreachable:
            "Impossible de joindre l’ordinateur. La connexion sera retentée automatiquement.",
        sampleUnreadable:
            "Happy Cloud a envoyé un relevé que cette version de Happy ne peut pas lire. Nouvelle tentative automatique.",
    },
    pins: {
        limitReached:
            "Une conversation contient au plus {limit} messages épinglés. Désépinglez-en un d’abord.",
    },
    pipelines: {
        versionUnreadable:
            "Cette version est écrite sous une forme que cette app ne peut pas encore lire.",
        runUnreadable: "Happy Cloud a renvoyé une exécution que cette app ne peut pas lire.",
        pipelineUnreadable: "Happy Cloud a renvoyé un pipeline que cette app ne peut pas lire.",
    },
    experiments: {
        inbox: "Boîte de réception",
        voice: "Appels vocaux",
        genuiFormsPreview: "Aperçu des formulaires GenUI",
    },
    newTabSend: {
        openFailed: "Impossible d’ouvrir la conversation. Réessayez.",
        gone: "Cette conversation n’existe plus.",
        nothingToSend: "Rien à envoyer.",
        pickChannel: "Choisissez un canal.",
        pickSomeone: "Choisissez quelqu’un.",
        messagingUnavailable: "La messagerie n’est pas disponible sur ce serveur.",
        notSent: "Le message n’a pas été envoyé. Réessayez.",
        tooLong: "Limitez le message à {max} caractères.",
    },
    messagingAgent: {
        yourAgent: "Votre agent",
        everyoneInChannel: "Notifier tout le monde dans ce canal",
        someone: "Quelqu’un",
    },
});
