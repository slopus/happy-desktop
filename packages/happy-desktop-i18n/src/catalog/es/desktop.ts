import { select, translation } from "../../message.js";
import type en from "../en/desktop.js";

export default translation<"es", typeof en>()({
    agentBroken: {
        askingToStop: "Pidiendo a Happy Agent que se detenga…",
        stopping: "Deteniendo Happy Agent…",
        starting: "Iniciando Happy Agent…",
        reconnecting: "Reconectando…",
        restartFailed: "No se pudo reiniciar. Copia los detalles de abajo para pedir ayuda.",
        restart: "Reiniciar Happy Agent",
        stopNow: "Detenerlo ahora",
        reconnectWhenBack: "Happy se reconectará cuando vuelva el agente local.",
        restartExternal: "Reinicia tu Happy Agent externo para reconectar.",
        localNotRespondingTitle: "El Happy Agent local no responde",
        brokenTitle: "Happy está en un estado defectuoso",
        diagnosticDetails: "detalles de diagnóstico",
        notResponding: "El Happy Agent local no responde.",
    },
    agentUpdate: {
        cameBackLate: "Happy Agent no volvió en el minuto siguiente a detenerse.",
        cameBackOnVersion: "Happy Agent volvió con la versión {version}, no con la {target}.",
        unknownVersion: "desconocida",
    },
    browser: {
        pageCrashed: "Esta página dejó de responder y se cerró.",
        noWorkspace: "El navegador no tiene un espacio de trabajo de Happy Agent.",
        updateForWorkspaceBrowser: "Actualiza Happy para usar el navegador del espacio de trabajo.",
        proxyFailed: "No se pudo abrir el proxy del navegador de Happy Agent.",
        updateForOwnProfile:
            "Actualiza Happy para abrir enlaces en tu propio perfil del navegador.",
        updateForPreviews: "Actualiza Happy para abrir vistas previas.",
        onlyLiveArtifactInline: "Solo un artefacto en vivo puede mostrarse integrado.",
        tabNetworkEnded:
            "La red de esta pestaña terminó y su agente ahora usa otra. Abre una pestaña nueva para continuar.",
        tabNetworkLost: "No se pudo volver a encontrar la red de esta pestaña.",
    },
    cloud: {
        signInFailed: "No se pudo iniciar sesión.",
        createFailed: "No se pudo crear el servidor.",
        replacementFailed:
            "Happy no pudo cambiar el inicio de sesión en este servidor. Inténtalo de nuevo.",
        accountChanged:
            "Tu inicio de sesión en Happy Cloud cambió. Vuelve a abrir la lista de servidores.",
        stillSigningIn: "Happy aún está iniciando sesión en este servidor. Inténtalo de nuevo.",
        signInEnded: "Tu sesión en este servidor terminó.",
        signInToOpen: "Inicia sesión en Happy Cloud para abrir este servidor.",
        verifyFailed:
            "Happy no pudo verificar tu cuenta. Vuelve a abrir la lista de servidores para reemplazar el inicio de sesión guardado.",
        nameTaken: "Ese nombre ya está en uso.",
        waitlistNotReserved:
            "No se pudo entrar en la lista de espera, así que @{name} aún no está reservado. Inténtalo de nuevo.",
        versionCantSignIn: "Esta versión de Happy no puede iniciar sesión en Happy Cloud.",
        signOutFailed:
            "Happy no pudo cerrar la sesión del servidor guardado aquí. Inténtalo de nuevo.",
        signInCancelled: "Se canceló el inicio de sesión.",
        notMember: "Esta cuenta de Happy Cloud no es miembro de este servidor.",
    },
    cloudJoin: {
        signInToJoin: "Inicia sesión para unirte.",
        couldNotAccept: "Happy Cloud no pudo aceptar esta invitación.",
        invitationForEmail:
            "Esta invitación es para {email}. Inicia sesión con ese correo para unirte.",
    },
    cloudSignInNotice: {
        noChiefOfStaff: "El Happy Agent de este ordenador no está ejecutando un Chief of Staff.",
        cantListTeams: "Este Happy Agent no puede listar equipos.",
        draftRefused: "{name} no pudo recibir el borrador.",
    },
    waitlist: {
        readyTitle: "¡El servidor de Happy Cloud @{name} ya está listo!",
        readyBody: "Ya no estás en la lista de espera. Haz clic para terminar de configurarlo.",
    },
    debug: {
        debuggerFailed: "La acción del depurador falló.",
        profilerFailed: "La acción del perfilador falló.",
    },
    gptLive: {
        wrongAgent: "Esta llamada de voz actúa solo sobre el trabajo de su propio agente.",
        connectionClosed: "Esta conexión de escritorio ya no está abierta.",
        needsDesktopApp:
            "Las llamadas de voz necesitan la app de escritorio de Happy; esta ventana no puede hacerlas.",
        notOnCloud:
            "Las llamadas de voz aún no están disponibles en los servidores de Happy Cloud.",
        agentOffline:
            "Este agente no está conectado. Las llamadas volverán a funcionar cuando se reconecte.",
        agentOfflineNamed:
            "{name} no tiene conexión. Las llamadas volverán a funcionar cuando se reconecte.",
    },
    mediaPreview: {
        fileFallbackName: "el archivo",
    },
    thisComputer: {
        linkBroke: "Se rompió el enlace de este ordenador con el servidor.",
    },
    connection: {
        closed: "Esta conexión de Happy Agent está cerrada.",
        conversationOpenFailed: "Happy no pudo abrir tu conversación.",
        noDailyUsageAgent: "Este Happy Agent no registra el uso diario.",
        noDailyUsageServer: "Este servidor no registra el uso diario.",
        catalogFailed: "Happy no pudo leer el catálogo de modelos de este Happy Agent.",
        notConnectedOrUpdating:
            "Happy no está conectado a este Happy Agent ahora mismo, o se está actualizando. Inténtalo de nuevo cuando se reconecte.",
        agentUnavailable: "Este Happy Agent ya no está disponible.",
        chiefOfStaffArchived: "Chief of Staff está archivado.",
        unreadableAnswer:
            "El servidor de Happy Agent dio una respuesta que el cliente no pudo leer.",
    },
    hostServices: {
        requestFailed: "Falló la solicitud al servicio de escritorio ({status}).",
        bridgesMissing: "La app de escritorio no informó de sus puentes.",
        bridgesStopped: "La app de escritorio dejó de informar de sus puentes.",
    },
    profile: {
        suggestedPhotoFailed: "No se pudo leer la foto sugerida ({status}).",
        emptyProfile:
            "Happy Agent guardó un perfil vacío. Añade un nombre y un correo, y vuelve a intentarlo.",
        nameSaveFailed: "No se pudo guardar tu nombre. Revisa tu conexión y vuelve a intentarlo.",
        photoUploadFailed: "Tu foto no se subió. Puedes añadirla más tarde en Ajustes.",
        enterAuthorName: "Introduce el nombre con el que firmar el trabajo.",
        enterGitEmail: "Introduce el correo que se usa para los commits de Git.",
        nameBeforePhoto: "Guarda primero tu nombre y luego añade una foto.",
        enterName: "Introduce tu nombre.",
    },
    providerClis: {
        couldNotDoThat: "Happy Agent no pudo hacer eso.",
    },
    directory: {
        notOnCloud: "Ese servidor no está en Happy Cloud.",
        signInNotKept:
            "Happy no pudo guardar el inicio de sesión de este servidor en este ordenador.",
        pictureFailed:
            "No se pudo poner la imagen del servidor. Puedes cambiarla más tarde en Ajustes.",
        connecting: "Conectando a este Happy Agent.",
        disconnected: "Este Happy Agent está desconectado.",
        starting: "Este Happy Agent se está iniciando.",
        reportedError: "Este Happy Agent informó de un error.",
        waitingReady: "Esperando a que este Happy Agent esté listo.",
        thisMac: "Este Mac",
        signInToUse: "Inicia sesión en este servidor para usarlo.",
        signInStarted: "El inicio de sesión en este servidor ya empezó.",
        noConnection: "Este servidor no tiene conexión.",
        signInStopped: "Se detuvo el inicio de sesión.",
        noConnectionYet: "El servidor aún no tiene conexión.",
        signInUnfinished: "Happy no pudo terminar de iniciar sesión en este servidor.",
        notMember: "No eres miembro de este servidor.",
        agentStarting: "Happy Agent se está iniciando.",
        notSetUp: "Happy Agent no está configurado en este ordenador.",
        localDisconnected: "El Happy Agent local está desconectado.",
        localConnecting: "Conectando al Happy Agent local.",
        cantStoreSignIn:
            "Este ordenador no puede guardar de forma segura tu inicio de sesión en Happy Cloud, así que Happy no puede mantener tu lugar en la lista de espera cuando se cierre.",
        openFailed: "Happy no pudo terminar de abrir este servidor.",
    },
    localSetup: {
        cantReachAgent: "Happy no pudo comunicarse con Happy Agent. Inténtalo de nuevo.",
        accountAddFailed: "Happy no pudo añadir esa cuenta. Inténtalo de nuevo.",
        downloadFailed: "Happy no pudo descargar Happy Agent.",
        startFailed: "Happy no pudo iniciar Happy Agent.",
        setupStateReadFailed: "Happy no pudo leer el estado de la configuración inicial.",
        downloadStateReadFailed: "Happy no pudo leer el estado de la descarga de Happy Agent.",
        connectionStateReadFailed: "Happy no pudo leer el estado de la conexión de Happy Agent.",
        restartAskFailed: "Happy no pudo pedir a Happy Agent que se iniciara de nuevo.",
        agentChanged: "El Happy Agent local cambió. Inténtalo de nuevo.",
        firstConversationFailed: "Happy no pudo abrir tu primera conversación.",
        timedOut: "Se agotó el tiempo tras {seconds} s",
        cantReachAgentShort: "No se pudo comunicar con Happy Agent",
        couldNotVerify: "No se pudo verificar",
        providerConfigUnreadable: "No se pudo leer la configuración de tu proveedor: {error}",
        noModelsEnabled: "No hay modelos activados",
        signInLookupFailed: "No se pudo buscar su inicio de sesión: {error}",
        signInUnreadable: "No se pudo leer su inicio de sesión",
        signInStartFailed: "Happy no pudo iniciar ese inicio de sesión.",
        notConnected:
            "Happy no está conectado a Happy Agent ahora mismo. Inténtalo de nuevo en un momento.",
        signInStopped: "El inicio de sesión se detuvo.",
        updateFailed: "Happy no pudo actualizar Happy Agent.",
        setupStartFailed: "Happy no pudo empezar a configurar Happy Agent.",
        continueFailed: "Happy no pudo continuar la configuración.",
        installStartFailed: "Happy no pudo iniciar esa instalación.",
        stopFailed: "Happy no pudo detener eso.",
        setupTokenUnsupported:
            "Esta versión de Happy Agent aún no admite un token de configuración. Actualiza Happy Agent y vuelve a intentarlo.",
        sandboxSetupFailed: "Happy no pudo iniciar la configuración del sandbox.",
        sandboxSkipFailed: "Happy no pudo omitir la configuración del sandbox.",
        daemonUnreachable: "Happy no pudo comunicarse con tu daemon de Happy Agent.",
        testRequestFailed: "La solicitud de prueba falló",
        testRequestImpossible: "Happy Agent no pudo enviar una solicitud de prueba a través de él",
        openAiCompatible: "Compatible con OpenAI",
    },
    connectionMenu: {
        completionAlways: "Siempre",
        completionFocused: "Con la ventana activa",
        completionNever: "Nunca",
        completionSound: "Sonido al terminar",
        clearNotifications: "Borrar todas las notificaciones",
        removeFromHappy: "Quitar de Happy",
    },
    window: {
        updateCheckFailed: "No se pudo buscar actualizaciones.",
        startingHere: "Iniciando Happy en este ordenador…",
        addHappy: "Añadir Happy",
        happyStoppedWorking: "Happy dejó de funcionar",
        readingSettings: "Leyendo los ajustes de escritorio…",
        chiefOfStaffUnavailable: "Chief of Staff aún no está disponible. Inténtalo de nuevo.",
        conversationUnavailable: "La conversación de {name} aún no está disponible.",
    },
    protocol: {
        updating: "Actualizando Happy Agent…",
        updateTo: "Actualizar a {version}",
        updateToLatest: "Actualizar a la última versión",
        external:
            "Este daemon lo proporciona un entorno de desarrollo externo; actualízalo allí y vuelve a conectar.",
        checkFailed: "Happy no pudo buscar su actualización: {error}",
        installVerified:
            "Instala la actualización verificada para reconectar con el protocolo actual.",
        checking: "Happy está buscando automáticamente una actualización compatible.",
        title: "Happy Agent está desactualizado",
    },
    localOff: {
        setUp: "Configurar este ordenador",
        copy: "Configura Happy Agent para ejecutar agentes con los archivos y herramientas de este ordenador. Happy Cloud funciona sin él.",
        connectCloud: "Conectar a Happy Cloud",
        title: "Happy Agent no se está ejecutando aquí",
    },
    cloudWeb: {
        signInToSee: "Inicia sesión para verlo aquí.",
        openOrSignIn: "Ábrelo en la app de Happy o inicia sesión para verlo aquí.",
        openInApp: "Ábrelo en la app de Happy.",
        sharedWithYou: select("kind", {
            space: "Alguien compartió un Space contigo",
            agent: "Alguien compartió un agente contigo",
            artifact: "Alguien compartió un artefacto contigo",
            workspace: "Alguien compartió un espacio de trabajo contigo",
            project: "Alguien compartió un proyecto contigo",
            service: "Alguien compartió un servicio contigo",
            surface: "Alguien compartió una Surface contigo",
            user: "Alguien compartió un perfil contigo",
            file: "Alguien compartió un archivo contigo",
            settings: "Alguien compartió una página de ajustes contigo",
        }),
        inviteInvalid: "Esta invitación no es válida",
        inviteExpired: "Esta invitación caducó",
        inviteRevoked: "Esta invitación se revocó",
        inviteExhausted: "Esta invitación ya se usó todas las veces posibles",
        inviteAccepted: "Esta invitación ya se aceptó",
        askForNew: "Pide una nueva a quien te la envió.",
        invited: "Tienes una invitación",
        joinNamed: "Unirse a {name}",
        openingNow: "Abriéndolo ahora…",
        expires: "Caduca el {date}.",
        openToJoin: "Ábrelo en la app de Happy para unirte.",
        signedInJoin: "Sesión iniciada. Únete para empezar a trabajar con tu equipo.",
        signInToJoin: "Inicia sesión con tu cuenta de Happy para unirte.",
    },
    webLink: {
        noun: select("kind", {
            space: "un Space",
            agent: "un agente",
            artifact: "un artefacto",
            workspace: "un espacio de trabajo",
            project: "un proyecto",
            service: "un servicio",
            surface: "una Surface",
            user: "un perfil",
            file: "un archivo",
            settings: "una página de ajustes",
        }),
    },
    network: {
        offlineTitle: "Sin conexión",
        offlineRetrying: "No hay conexión. Happy se reconectará cuando vuelva tu conexión.",
        offlineOnce: "No hay conexión. Conéctate a internet y vuelve a intentarlo.",
        noInternetTitle: "Sin conexión a internet",
        noInternetRetrying:
            "Tu red no está conectada a internet. Si tu Wi‑Fi pide iniciar sesión, hazlo y Happy se reconectará.",
        noInternetOnce:
            "Tu red no está conectada a internet. Si tu Wi‑Fi pide iniciar sesión, hazlo y vuelve a intentarlo.",
        blockedTitle: "Tu red está bloqueando Happy",
        blocked: "Tu red está bloqueando {target}. Prueba con otra red o desactiva tu VPN o proxy.",
        cantConnectTitle: "No se puede conectar a {target}",
        cantConnectRetrying:
            "Happy no pudo conectarse a {target}. Revisa tu conexión a internet. Happy lo sigue intentando.",
        cantConnectOnce:
            "Happy no pudo conectarse a {target}. Revisa tu conexión a internet y vuelve a intentarlo.",
    },
    handbook: {
        versionWithoutText: "El servidor respondió con una versión del manual sin su texto.",
        folderExists: "Ya hay una carpeta llamada «{name}» aquí.",
        folderExistsUnnamed: "Ya hay una carpeta con ese nombre aquí.",
        folderNameSlash: "El nombre de una carpeta no puede contener «/».",
        folderDepth:
            "Las carpetas se anidan como máximo {depth} niveles, y una carpeta no puede moverse dentro de sí misma.",
        folderGone: "Esa carpeta ya no existe.",
        privateSecurity:
            "Una página privada no puede ser un documento de seguridad, y un documento de seguridad no puede moverse a tu carpeta privada.",
        securityOwner: select("action", {
            apply: "Solo un propietario puede aplicar un documento de seguridad.",
            remove: "Solo un propietario puede quitar un documento de seguridad.",
        }),
        securityToggleOwner:
            "Solo un propietario puede convertir una página en documento de seguridad o dejar de hacerlo.",
        crossesPrivacy:
            "Las páginas privadas siguen siendo privadas: nada se mueve entre tu carpeta privada y el manual del equipo.",
        privateRoot: "Tu carpeta privada no se puede renombrar, mover ni eliminar.",
        staleNamed:
            "Alguien aplicó cambios más recientes a «{title}» desde que abriste esto. Ciérralo y revísalo de nuevo.",
        staleItem:
            "Alguien aplicó cambios más recientes a un elemento desde que abriste esto. Ciérralo y revísalo de nuevo.",
        removedNamed: "«{title}» se eliminó, así que no se puede aplicar.",
        removedItem: "se eliminó un elemento, así que no se puede aplicar.",
        privateApplySeparately:
            "Las páginas privadas se aplican por su cuenta, aparte del manual del equipo. Cierra esto y aplícalas por separado.",
        kilobytes: "{size} KB",
        alwaysBudget:
            "Los elementos siempre en contexto ocuparían {size}, más que los {limit} que recibe cada agente. Desactiva primero «Siempre en contexto» en un elemento.",
        alwaysBudgetUnknown:
            "Los elementos siempre en contexto ocuparían más que los {limit} que recibe cada agente. Desactiva primero «Siempre en contexto» en un elemento.",
        securityBudget:
            "Los documentos de seguridad ocuparían {size}, más que los {limit} que lee el revisor Auto. Acorta uno o desactiva primero «Documento de seguridad» en uno.",
        securityBudgetUnknown:
            "Los documentos de seguridad ocuparían más que los {limit} que lee el revisor Auto. Acorta uno o desactiva primero «Documento de seguridad» en uno.",
        revisionUnreadable: "No se pudo leer la revisión.",
        closed: "El manual está cerrado.",
        cantAdd: "No puedes añadir contenido al manual.",
        cantChange: "No puedes cambiar el manual.",
        removeNeedsApply: "Solo quienes pueden aplicar el manual pueden quitar una página.",
        thisItem: "este elemento",
    },
    composer: {
        quoteWaitSent: "Espera a que se envíe este mensaje",
        quoteVoiceDraft: "Un borrador de voz se envía sin citas",
        quoteMax: "Un mensaje puede llevar como máximo {count} citas",
    },
    cloudInvite: {
        invalidLink:
            "Este enlace de invitación no es válido. Revisa el enlace o pide una nueva invitación.",
        signedOut:
            "Tu sesión en Happy Cloud terminó. Inicia sesión en Happy Cloud y vuelve a intentarlo.",
        notListed: "Happy Cloud no muestra {server} para esta cuenta.",
    },
    space: {
        fileLoadFailed: "No se pudo cargar {path} desde este Space.",
        fileIncomplete: "El archivo {path} está incompleto.",
        memoryPermissionNotSaved: "El servidor no guardó el permiso de memoria.",
        invalidSpace: "El servidor devolvió un Space no válido.",
    },
    artifactLabels: {
        outsideChat: "Fuera de un chat",
        aBot: "Un bot",
        aTask: "Una tarea",
        aProject: "Un proyecto",
        aWorkspace: "Un espacio de trabajo",
        projectWorkspace: "{project} / espacio de trabajo",
        aConversation: "Una conversación",
        elsewhere: "En otro lugar",
        anAgent: "Un agente",
        you: "Tú",
        aPerson: "Una persona",
        someone: "Alguien",
        markdown: "Markdown",
        webPage: "Página web",
        image: "Imagen",
        imageSeries: "Serie de imágenes",
        video: "Vídeo",
        model: "Modelo 3D",
        file: "Archivo",
        document: "Documento",
        todoList: "Lista de tareas",
        calendar: "Calendario",
        genUi: "Gen UI",
        artifact: "Artefacto",
    },
    artifact: {
        fileUnreadable: "No se pudo leer el archivo del artefacto.",
        changedWhileDeciding:
            "Este artefacto cambió mientras decidías. Mira su última versión y vuelve a eliminarlo.",
        renameConflict: "Alguien lo cambió mientras tanto. Vuelve a cambiarle el nombre.",
    },
    general: {
        answerUnreadable: "No se pudo leer la respuesta del servidor.",
        agentNoLongerConnected: "Este Happy Agent ya no está conectado.",
        notAvailableHere: "No disponible aquí.",
        networkFailed:
            "Happy no pudo conectarse. Revisa tu conexión a internet y vuelve a intentarlo.",
        openAiCompatible: "Compatible con OpenAI",
    },
    form: {
        checkMarked: "Revisa las respuestas marcadas.",
        noLongerAnswerable: "Este formulario ya no se puede responder.",
    },
    mobileSetup: {
        readFailed: "Happy no pudo leer la configuración de Happy Mobile.",
        pairingSaved:
            "Tu vinculación está guardada. El control remoto se reanuda cuando este ordenador esté en línea.",
        localAgentUnreachable:
            "Happy no puede comunicarse con el Happy Agent local. Vuelve a conectar e inténtalo de nuevo.",
    },
    video: {
        megabytes: "{size} MB",
        tooLarge: "Este vídeo supera {limit} y no se pudo reducir para que quepa.",
        openTimeout: "El vídeo tardó demasiado en abrirse.",
        stalled: "El vídeo dejó de avanzar.",
        compressTimeout: "El vídeo tardó demasiado en reducirse.",
    },
    calls: {
        noSession: "El servidor respondió sin sesión.",
        closed: "Las llamadas están cerradas aquí.",
        turnedOff: "Las llamadas de voz están desactivadas en este servidor.",
        noCall: "El servidor respondió sin llamada.",
        callGone: "Esta llamada ya no está aquí.",
        noRecording: "El servidor no devolvió la grabación.",
        ended: "Esta llamada terminó.",
        notInCall: "Ya no estás en esta llamada.",
        unavailable: "Este servidor no ofrece llamadas.",
        archived: "Este canal está archivado, así que no puede tener llamadas.",
    },
    cloudChat: {
        noAnotherServer: "El chat de este servidor no puede crear otro servidor.",
        unreachable: "No se puede acceder a Happy Cloud ahora mismo.",
        themeSystem: "Sistema",
        themeLight: "Claro",
        themeDark: "Oscuro",
        sendFailed: "Happy no pudo enviar eso al chat.",
        readFailed: "No se pudo leer el chat.",
        answerNotSent: "Tu respuesta no se envió.",
        questionClosed: "Esa pregunta ya no está abierta.",
        answerRefused: "Este chat no acepta esa respuesta.",
        answerTooLong: "Es más de lo que acepta este chat. Prueba con una respuesta más corta.",
        completeFailed: "No se pudo completar el chat.",
        notReady: "El chat no está listo para completarse.",
        themePicked: "Se eligió el tema {theme}",
    },
    voice: {
        needsSignIn:
            "Esta cuenta de voz necesita volver a iniciar sesión. Inicia sesión en Happy Agent y empieza una llamada nueva.",
        apiKeyRejected:
            "OpenAI no aceptó la clave de API de esta cuenta. Actualiza la clave en Happy Agent y empieza una llamada nueva.",
        forbidden:
            "Esta cuenta no tiene permiso para usar la voz. Elige otra cuenta en Ajustes › Voz.",
        planUnsupported:
            "El plan de esta cuenta no incluye voz. Elige otra cuenta en Ajustes › Voz.",
        usageExhausted:
            "Esta cuenta agotó su cuota de voz. Inténtalo más tarde o elige otra cuenta en Ajustes › Voz.",
        setupTimeout:
            "La voz tardó demasiado en configurarse. Empieza una llamada nueva para volver a intentarlo.",
        readinessTimeout:
            "La voz no estuvo lista a tiempo. Empieza una llamada nueva para volver a intentarlo.",
        connectionLost: "Se cortó la conexión de voz. Empieza una llamada nueva para reconectar.",
        controlLost:
            "Happy Agent perdió el contacto con esta ventana. Empieza una llamada nueva para reconectar.",
        agentRestarted:
            "Happy Agent se reinició y eso terminó la llamada. Empieza una llamada nueva cuando vuelva.",
        connectAgent: "Conéctate a Happy Agent para usar GPT-Live.",
        agentNotReady: "Happy Agent no está listo para una llamada de voz.",
        noDesktopControl: "Este Happy Agent no admite el control de escritorio de GPT-Live.",
        apiKeyAccount: "{name} · Clave de API de OpenAI",
        subscriptionAccount: "{name} · Suscripción a Codex",
        configureProvider:
            "Configura una suscripción a Codex o un proveedor de API de OpenAI activado para usar GPT-Live.",
        availabilityFailed: "No se pudo comprobar la disponibilidad de GPT-Live.",
        micReleaseTimeout: "No se pudo liberar el micrófono a tiempo.",
        micRevokeFailed: "No se pudo revocar el permiso anterior del micrófono.",
        micReleaseFailed: "No se pudo liberar el micrófono.",
        callFailed: "La llamada de voz falló. Empieza una llamada nueva para reconectar.",
        agentEndedWhileStopping:
            "Happy Agent terminó la llamada al detenerse. Empieza una llamada nueva cuando vuelva.",
        closeUnreachable: "La orden de cierre de voz no pudo llegar a Happy Agent.",
        closeUnconfirmed: "La conexión de voz terminó antes de poder confirmar su cierre.",
        closeMismatch: "La respuesta de cierre de voz no correspondía a esta ventana.",
        controlNotReady: "El control de voz no está listo.",
        contextContract:
            "El contexto de escritorio de voz no coincidía con el contrato de control.",
        contextTooLarge: "El contexto de escritorio de voz superó su límite de tamaño.",
        controlDisconnected:
            "El control de voz se desconectó. Empieza una llamada nueva para reconectar.",
        invalidControlMessage: "Happy Agent envió un mensaje de control de voz no válido.",
        controlEarlyData: "El control de voz envió datos antes de abrirse.",
        controlMismatch: "El control de voz no correspondía a esta llamada y ventana.",
        contextStartFailed: "No se pudo iniciar el contexto de escritorio de voz.",
        handshakeRepeated: "El control de voz repitió su negociación inicial.",
        readinessLost:
            "La voz perdió la disponibilidad del proveedor. Empieza una llamada nueva para reconectar.",
        transcriptTiming: "Los tiempos de la transcripción de voz no eran válidos.",
        actionTooEarly:
            "La voz pidió una acción de escritorio antes de que el proveedor estuviera listo.",
        actionUnhandled: "No se pudo gestionar la acción de voz solicitada.",
        connectTimeout:
            "Se agotó el tiempo de conexión de voz. Empieza una llamada nueva para volver a intentarlo.",
        accountUnavailable:
            "La cuenta de voz seleccionada no está disponible. Elige una cuenta activada.",
        agentDisconnected: "Happy Agent se desconectó antes de que empezara la llamada de voz.",
        micDenied: "Se denegó el acceso al micrófono.",
        mediaFailed: "No se pudo conectar el audio de la voz.",
        contextDoesNotFit: "El contexto de escritorio de voz no cabía en la solicitud de conexión.",
        responseMismatch:
            "La respuesta de conexión de voz no correspondía a esta llamada y cuenta.",
        unsupportedAddress: "Happy Agent proporcionó una dirección de control de voz no admitida.",
        startFailed: "No se pudo iniciar la llamada de voz.",
        ended: "La llamada de voz terminó.",
        notAvailable: "La voz no está disponible en este agente.",
        chooseAccount: "Elige una cuenta de voz para este agente en los ajustes de Voz.",
        configureProviderOnAgent:
            "Configura una suscripción a Codex o un proveedor de API de OpenAI activado en este agente para usar la voz.",
        connectFailed: "No se pudo conectar la llamada de voz.",
        buildUnsupported: "Esta compilación de escritorio no admite llamadas de GPT-Live.",
        availabilityCheckFailed:
            "No se pudo comprobar la disponibilidad de la voz. Revisa la conexión de este agente.",
        previousNotClosed: "No se pudo confirmar que la llamada de voz anterior se cerrara.",
    },
    task: {
        cloudNoProjects: "Happy Cloud no tiene proyectos ni espacios de trabajo.",
        endedBeforeAcceptance:
            "La conexión terminó antes de confirmarse la aceptación del mensaje.",
        agentNoAnswer: "El agente no respondió a tiempo.",
        archiveForbidden: select("verb", {
            archive:
                "No puedes archivar «{name}». Solo puede hacerlo su propietario o el propietario del equipo.",
            unarchive:
                "No puedes desarchivar «{name}». Solo puede hacerlo su propietario o el propietario del equipo.",
        }),
        changedWhileLooking: "«{name}» cambió mientras lo mirabas. Inténtalo de nuevo.",
        privateIsFinal: "«{name}» es privado para siempre una vez que ha empezado.",
        privacyOwnerOnly: "Solo el propietario de «{name}» puede cambiar su privacidad.",
        changedWhileRenaming:
            "«{name}» cambió mientras le cambiabas el nombre. Inténtalo de nuevo.",
        deleteNotPrivate: "Esta tarea no es privada, así que no se puede eliminar.",
        deleteNotPrivateNamed: "«{name}» no es privado, así que no se puede eliminar.",
        deleteOwnerOnly: "Solo el propietario de esta tarea puede eliminarla.",
        deleteOwnerOnlyNamed: "Solo el propietario de «{name}» puede eliminarlo.",
    },
    draft: {
        changed: "El borrador cambió. Inténtalo de nuevo.",
        saveFailed: "No se pudo guardar el borrador. Inténtalo de nuevo.",
        chiefOfStaffSaving:
            "El borrador de Chief of Staff aún se está guardando. Inténtalo de nuevo.",
        endedBeforeSave: "La conexión terminó antes de confirmarse que el borrador se guardó.",
    },
    cloudMessages: {
        sessionChanged: "La sesión de Cloud cambió.",
        stillConnecting: "Tu cuenta de Cloud aún se está conectando.",
        taskNotSaved:
            "No se pudo guardar esta tarea en este dispositivo. Revisa el almacenamiento disponible.",
        notConnected: "Cloud no está conectado.",
        uploadUnfinished: "Un archivo no ha terminado de subirse.",
        removedElsewhere: "Mensaje eliminado en otra ventana.",
        discarded: "Mensaje descartado.",
        cardChatNotStarted: "El servidor no inició el chat de esta tarjeta como se pidió.",
        stillConnectingShortly:
            "Tu cuenta de Cloud aún se está conectando. Inténtalo de nuevo en breve.",
        messageNotSaved:
            "No se pudo guardar este mensaje en este dispositivo. Revisa el almacenamiento disponible y vuelve a intentarlo.",
        messageRefused: "No se aceptó el mensaje. Tu borrador local se conserva.",
        acceptanceUnconfirmed:
            "No se pudo confirmar la aceptación del mensaje. Revisa la conversación antes de volver a intentarlo.",
        taskNotSavedRetry:
            "No se pudo guardar esta tarea en este dispositivo. Revisa el almacenamiento disponible y vuelve a intentarlo.",
    },
    activity: {
        subagent: "Subagente",
        retrying: "Reintentando",
        waiting: "Esperando",
        thinking: "Pensando",
        preparingTools: "Preparando herramientas",
        runningTools: "Ejecutando herramientas",
        working: "Trabajando",
        idle: "Inactivo",
    },
    compatibility: {
        outdated:
            "Happy Agent en esta máquina tiene la versión {version}, pero esta compilación de Happy necesita una versión más reciente.",
        outdatedMinimum:
            "Happy Agent en esta máquina tiene la versión {version}, pero esta compilación de Happy necesita al menos la versión {minimum}.",
        compatible: "El servidor de Happy Agent es compatible.",
        checking:
            "La comprobación de compatibilidad del servidor de Happy Agent aún está en curso.",
    },
    calendar: {
        chooseDates: "Elige una fecha de inicio y una de fin.",
        endsBeforeStart: "Termina antes de empezar.",
        tooLong: "Un evento puede durar como máximo 366 días.",
        seriesEndsBeforeStart: "La serie termina antes de empezar.",
        chooseWeekday: "Elige al menos un día de la semana.",
        eventUntitled: "un evento sin título",
        eventQuoted: "«{title}»",
        deletedFirst: "Alguien eliminó {event} antes, así que tu cambio no se guardó.",
        changedFirst:
            "Alguien cambió {event} antes, así que tu cambio no se guardó. Ahora se muestra su versión.",
    },
    vault: {
        nameEmpty: "Ponle un nombre.",
        nameArtifactSuffix: "Un nombre no puede terminar en «.artifact».",
        nameReserved: "Ese nombre está reservado.",
        nameSlash: "Un nombre no puede contener «/» ni «\\».",
        nameControl: "Un nombre no puede contener caracteres de control.",
        nameTooLong: "Ese nombre es demasiado largo.",
        fileUnreadable: "No se pudo leer el archivo.",
        appVersionUnreadable: "No se pudo leer esta versión de la app.",
        appFileUnreadable: "No se pudo leer el archivo de la app.",
        rootName: "Bóveda",
        versionGone: "Esta versión ya no se conserva.",
        skillsUnsupportedRevert:
            "Este servidor aún no puede volver a convertir una carpeta Skills en una normal.",
        skillsUnsupported:
            "Este servidor aún no puede convertir una carpeta en una carpeta Skills.",
        nameUsedThat: "Ese nombre ya se usa en esa carpeta.",
        nameUsedNamedThat: "«{name}» ya se usa en esa carpeta.",
        folderNotMade: "No se pudo crear la carpeta «{path}».",
        versionNumberGone: "La versión {number} ya no se conserva.",
        nameUsedNamedThis: "«{name}» ya se usa en esta carpeta.",
    },
    systemMonitor: {
        unreachable: "No se pudo acceder a la máquina. La conexión se reintenta automáticamente.",
    },
    vaultRetention: {
        maxVersions: "Conserva entre 1 y 10.000 versiones.",
        maxAge: "Descarta versiones tras 1 a 36.500 días.",
        keepAll: "Conserva todas las versiones de 0 a 36.500 días.",
        thinningSteps: "Usa como máximo 8 pasos de depuración.",
        stepAfter: "Empieza cada paso tras 0 a 36.500 días.",
        stepEvery: "Conserva una versión cada 1 a 3.650 días.",
        stepOrder: "Cada paso debe empezar después del anterior.",
        trash: "Conserva la Papelera de 1 a 3.650 días.",
    },
    surfaces: {
        noSharedSurfaces:
            "Este Happy Agent no tiene documentos, listas de tareas ni calendarios compartidos.",
        cantCreate: select("kind", {
            system_monitor: "Este Happy Agent aún no puede crear monitores del sistema.",
            vault: "Este Happy Agent aún no puede crear bóvedas.",
        }),
        noSharedChats: "Este Happy Agent aún no puede tener chats compartidos.",
        cantHaveChat: "Esto no puede tener un chat.",
        kindCantHaveChat: select("kind", {
            system_monitor: "Este monitor del sistema no puede tener un chat.",
            chat: "Este chat no puede tener un chat.",
            vault: "Esta bóveda no puede tener un chat.",
            artifact: "Este artefacto no puede tener un chat.",
            bot: "Este bot no puede tener un chat.",
            task: "Esta tarea no puede tener un chat.",
        }),
        connectionClosed: "Esta conexión se cerró.",
        chatNotOpened: "No se abrió el chat.",
        kindNotMade: select("kind", {
            system_monitor: "No se creó este monitor del sistema.",
            chat: "No se creó este chat.",
            vault: "No se creó esta bóveda.",
            artifact: "No se creó este artefacto.",
            bot: "No se creó este bot.",
            task: "No se creó esta tarea.",
        }),
    },
    theme: {
        system: "Sistema",
        light: "Claro",
        dark: "Oscuro",
    },
    machinePlugins: {
        noSignIn: "Los plugins de esta máquina no tienen inicio de sesión.",
        cantInstallVersion: "Esta máquina no puede instalar esta versión.",
        noLongerOffered: "Este plugin ya no se ofrece.",
        noServerSwitch:
            "Los plugins de una máquina no tienen un interruptor para todo el servidor.",
        noLabel: "Los plugins de una máquina no tienen etiqueta.",
        noDefaultTools: "Los plugins de una máquina no tienen herramientas predeterminadas.",
    },
    skills: {
        unreadable: "No se puede leer su SKILL.md.",
        invalid: "Su SKILL.md no es una skill válida.",
    },
    workspace: {
        cloudNoTerminals: "Happy Cloud no tiene terminales.",
        fileNotChanged: "{path} ya no está entre los cambios de este checkout.",
        commandNoArguments: "/{command} no acepta argumentos.",
        commandGone: "/{command} ya no está disponible.",
        groupGone: "Ese grupo ya no aparece en la lista.",
        startFailed: "No se pudo iniciar la conversación.",
        alreadyBeingMade: select("kind", {
            task: "La tarea ya se está creando.",
            bot: "El bot ya se está creando.",
        }),
        firstMessageNeeded: "Escribe un primer mensaje para crear una tarea.",
        noChiefOfStaff: "Chief of Staff no está disponible en este Happy Agent.",
        cannotChooseFolder: "Esta ventana no puede elegir una carpeta.",
        folderPickerFailed: "No se pudo abrir el selector de carpetas. Inténtalo de nuevo.",
        githubRepoFormat:
            "Introduce un repositorio de GitHub como propietario/repositorio o una URL de GitHub.",
        botNeedsName: "Un bot necesita un nombre.",
        instructionsTooLong: "Las instrucciones pueden ocupar como máximo 32 KB.",
        dockerImageEmpty: "Indica la imagen de Docker en la que ejecutar.",
        dockerImageSpaces: "El nombre de una imagen de Docker no puede contener espacios.",
    },
    slashCommands: {
        usage: "Uso de tokens de la sesión.",
        tasks: "Muestra la lista de tareas de la sesión.",
        agents: "Supervisa los subagentes delegados.",
        goal: "Muestra el objetivo de la sesión.",
        ps: "Lista los terminales en segundo plano.",
        abort: "Detiene la ejecución actual.",
    },
    attachments: {
        maxFiles: "Un mensaje puede llevar como máximo {count} archivos e imágenes.",
        changed: "Este adjunto cambió. Vuelve a adjuntarlo.",
        cloudChatOnly: "Solo se pueden adjuntar archivos en un chat de Happy Cloud que ya exista.",
        notAccepted: "El servidor no aceptó el archivo.",
        notSent: "El servidor no envió el archivo.",
        fileTooLarge:
            "{name} es demasiado grande para adjuntarlo. Los archivos pueden ocupar como máximo 500 MB.",
        photoTooLarge:
            "{name} es demasiado grande para adjuntarlo. Las fotos pueden ocupar como máximo 50 MB.",
    },
    pictures: {
        botPictureInvalid: "La imagen debe ser PNG, JPEG o WebP, de hasta 8 MiB y 25 megapíxeles.",
    },
    pluginJobs: {
        ship: "Publicar",
        apps: "Apps móviles",
        web: "Web y navegación",
        growth: "Crecimiento",
        githubSummary: "Código, pull requests, issues y CI",
        githubNeeds: "GitHub App o token",
        vercelSummary: "Despliegues, registros y dominios",
        accessToken: "Token de acceso",
        cloudflareSummary: "DNS, Workers y Pages",
        apiToken: "Token de API",
        kubernetesSummary: "Cargas de trabajo, registros y eventos",
        serviceAccountToken: "Token de cuenta de servicio",
        appStoreSummary: "Compilaciones, TestFlight y reseñas",
        teamApiKey: "Clave de API del equipo",
        googlePlaySummary: "Versiones, fichas y reseñas",
        serviceAccountKey: "Clave de cuenta de servicio",
        browserUseSummary: "Tareas de navegador alojadas",
        apiKey: "Clave de API",
        browserbaseSummary: "Sesiones de navegador en la nube",
        revenuecatSummary: "Suscripciones y métricas",
        firecrawlSummary: "Extrae datos y busca en la web",
        grafanaSummary: "Paneles y alertas",
        gitlabSummary: "Código, merge requests y CI",
        gitlabNeeds: "Inicio de sesión en GitLab",
        searchConsoleSummary: "Tráfico de búsqueda e indexación",
        stripeSummary: "Pagos y clientes",
        telegramSummary: "Un bot al que tu equipo puede escribir",
        botToken: "Token del bot",
        modelsSummary: "Modelos de muchos laboratorios",
        noSignIn: "Sin inicio de sesión",
        mcpSummary: "Cualquier servidor MCP, por su dirección",
        serverAddress: "Dirección del servidor",
    },
    cloudProviders: {
        myAccount: "Mi cuenta",
        providerConnected: "{provider} conectado",
        nameNotSaved: "{done}, pero no se guardó su nombre",
        codeExpired: "El código caducó",
        signInFailed: "No se pudo iniciar sesión",
        signInRejected: "{provider} no aceptó el inicio de sesión. Inténtalo de nuevo.",
        alreadyAdded: "Ya añadido",
        createFailed: "No se pudo crear el proveedor",
        keyAdded: "Clave de API añadida",
        keyAddFailed: "No se pudo añadir la clave",
        accessKeysAdded: "Claves de acceso añadidas",
        accessKeysAddFailed: "No se pudieron añadir las claves",
        claudeConnected: "Claude conectado",
        tokenAddFailed: "No se pudo añadir el token",
        notRemoved: "No se quitó",
        notRenamed: "No se cambió el nombre",
        notReplaced: "No se reemplazó",
        partlyReplaced: "Reemplazado en parte",
        connectionNotChanged: "Conexión sin cambios",
        modelsUnconfirmed: "El servidor no confirmó los modelos del proveedor.",
        createdUnnamed: "Happy Cloud no indicó qué proveedor creó.",
    },
    availability: {
        reportedError: "Este Happy Agent informó de un error.",
        showingLast: "Se muestra el último estado confirmado.",
        showingLastReconnecting:
            "Se muestra el último estado confirmado mientras se reconecta automáticamente.",
        unavailable: "Este Happy Agent no está disponible.",
        reconnectingAutomatically: "Reconectando automáticamente.",
        notConnected: "Happy no está conectado a este Happy Agent.",
        connecting: "Conectando a este Happy Agent.",
        reconnecting: "Este Happy Agent se está reconectando.",
        stillConnecting: "Este Happy Agent aún se está conectando.",
        onlineVersion: "Happy Agent {version} está en línea.",
        online: "Happy Agent está en línea.",
        daemonError: "El daemon de Happy Agent informó de un error.",
        waitingReachable: "Esperando a que este Happy Agent sea accesible.",
        connectingEllipsis: "Conectando a este Happy Agent…",
        reconnectingShowingLast:
            "Reconectando a este Happy Agent. Se muestra el último estado confirmado.",
        reconnectAttempt:
            "Happy no está conectado a este Happy Agent. El intento de reconexión {attempt} es automático.",
        notConnectedReconnecting:
            "Happy no está conectado a este Happy Agent. Reconectando automáticamente.",
    },
    inferenceDiscovery: {
        checkFailed: "No superó la comprobación.",
        cloudCantUse: "Happy Cloud aún no puede usarlo.",
        runForbidden:
            "Happy solo puede buscar en tu propio ordenador, y tu rol debe permitirte añadir conexiones de IA.",
        runUnavailable: "Este ordenador no está conectado, o Happy aún no puede buscar en él.",
        runInterrupted: "La búsqueda se interrumpió.",
        runOffline: "Este ordenador no se conectó a tiempo.",
        runRateLimited:
            "Happy buscó en este ordenador demasiadas veces. Inténtalo de nuevo en un minuto.",
        origin: select("origin", {
            shell_env: "De la configuración de tu terminal",
            happy_agent: "De Happy Agent",
            codex: "De Codex",
            claude_code: "De Claude Code",
            grok: "De Grok",
            aws: "De tus ajustes de AWS",
        }),
        openAiKey: "Clave de API de OpenAI",
        anthropicKey: "Clave de API de Anthropic",
        grokKey: "Clave de API de Grok",
        geminiKey: "Clave de API de Gemini",
        providerKey: "Clave de API de {provider}",
        subscription: "Suscripción",
        endsIn: "termina en {last4}",
    },
    refusals: {
        groupUnread: "Happy aún está leyendo los espacios de trabajo de este Happy Agent.",
        groupUnlisted: "Ese proyecto o espacio de trabajo ya no aparece en la lista.",
        taskArchived:
            "Esta tarea está archivada. Solo su propietario o un propietario del equipo puede recuperarla.",
        taskArchivedOpen: "Esta tarea se archivó. Ábrela de nuevo para recuperarla.",
        taskRestoring: "Recuperando esta tarea…",
        taskArchiving: "Archivando… Esta tarea vuelve en cuanto termine el archivado.",
        agentArchived: "Este agente está archivado. Su conversación sigue aquí para leerla.",
        botDisabled: "Las políticas del servidor ya no te permiten usar este bot.",
        surfaceChatOther:
            "La carpeta de un chat compartido solo contiene la conversación de ese chat.",
        worktreeCreating: "Este espacio de trabajo aún se está creando.",
        worktreeFailed: "No se pudo crear este espacio de trabajo.",
        worktreeRemoving: "Este espacio de trabajo se está eliminando.",
        worktreeRemoved: "Este espacio de trabajo se eliminó.",
        worktreeMissing: "La carpeta de este espacio de trabajo ya no está en el disco.",
        worktreeNotReady: "Este espacio de trabajo no está listo.",
        projectCloning: "Este proyecto aún se está clonando.",
        projectFailed: "No se pudo clonar este proyecto.",
        projectMissing: "La carpeta de este proyecto ya no está en el disco.",
        projectNotReady: "Este proyecto no está listo.",
    },
    thinking: {
        off: "Desactivado",
        on: "Activado",
        minimal: "Mínimo",
        low: "Bajo",
        medium: "Medio",
        high: "Alto",
        xhigh: "Extra alto",
        max: "Máximo",
        ultra: "Ultra",
        persistent: "Persistente",
    },
    permissions: {
        auto: "Auto",
        fullAccess: "Acceso total",
    },
    fileLink: {
        readOnly:
            "Este archivo pertenece a otro espacio de trabajo, así que se abre en modo de solo lectura.",
        offline: "Happy no está conectado ahora mismo, así que no se pudo leer el archivo.",
        stillPreparing: "Ese espacio de trabajo aún se está preparando.",
        cloudNoWorkspaces: "Happy Cloud no tiene espacios de trabajo de los que leer un archivo.",
        agentMissing: "Ese agente no existe en este Happy Agent.",
        agentArchived: "Ese agente se archivó.",
        workspaceMissing: "Ese espacio de trabajo no existe en este Happy Agent.",
        workspaceArchived: "Ese espacio de trabajo se archivó.",
        workspaceFailed:
            "No se pudo crear ese espacio de trabajo, así que no tiene archivos que mostrar.",
        noSuchFile: "Ese espacio de trabajo no tiene ese archivo.",
    },
    tunnels: {
        nameEmpty: select("what", {
            route: "Ponle un nombre a la ruta.",
            tunnel: "Ponle un nombre al túnel.",
        }),
        nameTooLong: "El nombre puede tener como máximo {max} caracteres.",
        upstreamFormat:
            "Introduce el destino como http://host:puerto o https://host:puerto, tal como lo alcanza la máquina del túnel.",
        upstreamPath: "El destino es solo un host y un puerto, sin ruta.",
        hostFormat:
            "Introduce el host que usan los agentes como nombre DNS, por ejemplo grafana.internal, sin esquema ni puerto.",
        headerName:
            "Introduce el nombre del encabezado de la credencial, por ejemplo Authorization.",
        headerPrefix: "El prefijo del encabezado puede tener como máximo 32 caracteres.",
        valueLength: "El valor de la credencial tiene entre 16 y 4096 caracteres.",
        valueCharacters:
            "El valor de la credencial usa caracteres ASCII imprimibles, excepto [ y ].",
        noJoinCommand: "Happy Cloud no envió un comando para unirse.",
        revokedOrHidden: "Se revocó {name}, o ya no se te muestra.",
        alreadyRevoked: "{name} ya se revocó, o ya no se te muestra.",
        alreadyRemoved: "{name} ya se quitó.",
    },
    configChanges: {
        effortNone: "Ninguno",
        effortMinimal: "Mínimo",
        effortLow: "Bajo",
        effortMedium: "Medio",
        effortHigh: "Alto",
        effortXhigh: "Extra alto",
        effortMax: "Máximo",
        effortUltra: "Ultra",
        effortPersistent: "Persistente",
        speedDefault: "Predeterminada",
        speedFast: "Rápida",
        model: "Modelo {before} → {after}",
        account: "Cuenta {before} → {after}",
        accountChanged: "Cuenta cambiada",
        provider: "Proveedor seleccionado cambiado: {before} → {after}",
        effort: "Esfuerzo {before} → {after}",
        permissions: "Permisos {before} → {after}",
        speed: "Velocidad {before} → {after}",
    },
    secrets: {
        storeUnavailable: "El almacén de secretos ya no está disponible.",
        gone: "Este secreto ya no existe.",
        noTwoFactor: "Este secreto ya no existe, o este servidor aún no puede generar códigos 2FA.",
        codeUnreadable:
            "Happy no pudo leer el código del servidor. Actualiza Happy y vuelve a intentarlo.",
        cloudUnavailable: "Happy Cloud no está disponible.",
        storeGone: "El almacén de secretos ya no está disponible.",
        agentUnavailable: "Este Happy Agent no está disponible.",
    },
    upload: {
        empty: "Este archivo está vacío.",
        photoTooLarge: "Las fotos pueden ocupar como máximo 50 MB.",
        fileTooLarge: "Los archivos pueden ocupar como máximo 500 MB.",
        invalidProgress: "El servidor devolvió un progreso de subida no válido.",
        invalidRange: "El servidor devolvió un rango de bytes no válido.",
        processing: "El servidor no ha terminado de procesar este archivo.",
        chunkUnacknowledged: "El servidor no confirmó el fragmento subido.",
        videoNotUploaded: "Este vídeo no se ha subido.",
        noPoster: "No se pudo crear una vista previa de este vídeo, así que no se puede enviar.",
        invalidPoster: "El servidor devolvió una miniatura de vídeo no válida.",
    },
    chat: {
        attachedImage: "Imagen adjunta",
        notOpen: "Esta conversación no está abierta.",
        loadingEarlier: "Cargando mensajes anteriores…",
        earlierUnavailable: "Mensajes anteriores no disponibles",
        actionNotApplied: "Acción no aplicada",
        closedBeforeSent: "La conversación se cerró antes de enviar esto.",
        failureGone: "Este error ya no está en la conversación.",
        failureHandled: "Este error ya se gestionó.",
        notReady: "La conversación no está lista.",
        usageUnavailable: "El uso aún no está disponible.",
    },
    teams: {
        notHeld:
            "Solo puedes dar o quitar lo que tienes tú, y esto daría o quitaría un permiso que no tienes.",
        notOwner:
            "Solo un propietario da o quita la marca de propietario, o invita a un propietario.",
        ownerOnly: "Solo los propietarios tienen este permiso; no se le puede dar a ningún equipo.",
        unknownPermission: "Este servidor ya no tiene ese permiso.",
        teamCycle: "Eso pondría el equipo dentro de sí mismo, así que no se añadió.",
        tooManyNested: "Este equipo ya contiene el máximo de equipos permitido.",
        tooManyTeams: "Este servidor ya tiene el máximo de equipos permitido.",
        lastOwner: "Primero el servidor necesita otro propietario.",
        derivedTeam:
            "Owners, Members, Shared Bots y External Users siguen al propio servidor: nadie se añade ni se quita de ellos, ningún equipo va dentro de ellos y no se pueden eliminar. Shared Bots y External Users no tienen permisos; las políticas indican lo que pueden hacer.",
        teamTaken: "Ya existe un equipo con el ID de este nombre. Elige otro nombre.",
        noTeamsYet: "Este servidor aún no tiene equipos. Llegarán con su próxima actualización.",
        nameEmpty: "Ponle un nombre al equipo.",
        nameTooLong: "El nombre de un equipo tiene como máximo {max} caracteres.",
        descriptionTooLong: "La descripción de un equipo tiene como máximo {max} caracteres.",
        deletedMeanwhile: "Este equipo se eliminó mientras tanto.",
    },
    sessions: {
        layoutTabsMax: "Una disposición tiene como máximo 64 pestañas. Cierra una para abrir otra.",
        botGone: "Este bot ya no aparece en la lista.",
        threadNotCreated:
            "Puede que el nuevo hilo no se haya creado: {error} Revisa la lista de tareas antes de volver a intentarlo.",
        threadNotCreatedNamed:
            "Puede que «{name}» no se haya creado: {error} Revisa la lista de tareas antes de volver a intentarlo.",
        threadSetupUnconfirmed:
            "El nuevo hilo se creó, pero no se confirmó su configuración: {error} Revisa la tarea antes de volver a intentarlo.",
        threadSetupUnconfirmedNamed:
            "«{name}» se creó, pero no se confirmó su configuración: {error} Revisa la tarea antes de volver a intentarlo.",
        workspaceUnlisted: "El espacio de trabajo ya no aparece en la lista.",
    },
    messaging: {
        noPermission: "No tienes permiso para hacer eso aquí.",
        channelNameTaken: "Ya existe un canal con ese nombre.",
        closed: "La mensajería está cerrada aquí.",
        noChannel: "El servidor respondió sin canal.",
        channelNameEmpty: "Ponle un nombre al canal.",
        pickSomeone: "Elige a alguien a quien escribir.",
        dmMax: "Un mensaje directo incluye como máximo a {max} personas.",
        unavailable: "La mensajería no está disponible aquí.",
        sendFailed: "No se pudo enviar ese mensaje: {reason}",
        editFailed: "No se pudo guardar esa edición: {reason}",
        deleteFailed: "No se pudo eliminar ese mensaje: {reason}",
        channelClosed: "Este canal está cerrado aquí.",
        channelUnread: "Este canal aún no se ha leído.",
        attachmentsMax: "Un mensaje puede tener hasta 10 adjuntos.",
        downloadsUnavailable: "Las descargas de archivos no están disponibles aquí.",
        fileNotReturned: "El servidor no devolvió el archivo.",
        messageUnavailable:
            "Este mensaje no está disponible. Puede que se haya eliminado o que no tengas acceso a él.",
        browser: "Navegador",
        someone: "Alguien",
    },
    profilePhoto: {
        format: "La foto de perfil debe ser una imagen PNG, JPEG o WebP.",
        size: "La foto de perfil no puede ocupar más de 8 MiB.",
        pixels: "La foto de perfil no puede superar los 25 megapíxeles.",
        sourceSize: "Elige una imagen de 50 MiB como máximo.",
        sourcePixels: "Elige una imagen de 50 megapíxeles como máximo.",
        unreadable: "Happy no pudo leer esta imagen. Prueba con otro archivo PNG, JPEG o WebP.",
        changedElsewhere: "El perfil cambió en otro lugar mientras tanto. Inténtalo de nuevo.",
        noSavedProfile:
            "Happy Agent aún no tiene un perfil guardado para ti. Guarda primero tu nombre.",
        agentUnreadable:
            "Happy Agent no pudo leer esta imagen. Prueba con otro archivo PNG, JPEG o WebP.",
        removeFailed: "Happy Agent no pudo quitar la foto.",
        offline: "Happy no está conectado ahora mismo. Inténtalo de nuevo cuando se reconecte.",
    },
    plugins: {
        connectionClosed: "Esta conexión de Happy Cloud está cerrada.",
        noInstallation: "La respuesta del servidor no tenía ninguna instalación.",
        fieldsRefused: "Se rechazaron algunos campos.",
        noSignInAddress: "El servidor no dio ninguna dirección de inicio de sesión.",
        noPlugins: "Este servidor no tiene plugins.",
    },
    members: {
        noEmail: "Este servidor aún no puede enviar correos. Crea un enlace en su lugar.",
        inviteClosed: "Esa invitación ya se aceptó, se revocó o caducó.",
        noInvite: "El servidor respondió sin invitación.",
        tooManyInvites:
            "Se hicieron demasiadas invitaciones hace un momento. Inténtalo de nuevo en un minuto.",
        resendTooSoon: "Su correo se envió hace menos de un minuto. Reenvíalo dentro de un minuto.",
        tooManyChanges: "Demasiados cambios hace un momento. Inténtalo de nuevo en un minuto.",
    },
    projectAdd: {
        noAnswer:
            "No se pudo añadir «{folder}»: el Happy Agent de esta máquina no respondió. Inténtalo de nuevo.",
        unreadable:
            "No se pudo añadir «{folder}»: el Happy Agent de esta máquina dio una respuesta que Happy no pudo leer.",
        missing: "«{folder}» ya no existe.",
        notDirectory: "«{folder}» es un archivo, no una carpeta.",
        inaccessible: "No se puede leer «{folder}». Revisa sus permisos y vuelve a intentarlo.",
        notGit: "«{folder}» no es un repositorio de Git. Añade una carpeta que contenga un repositorio.",
        notTopLevel:
            "«{folder}» está dentro de un repositorio de Git. Elige en su lugar la carpeta raíz del repositorio.",
        managedNotReady: "«{folder}» es un espacio de trabajo gestionado que aún no está listo.",
    },
    genUi: {
        termsUnreadable:
            "No se pudo leer la solicitud de secreto del agente. Pídele una tarjeta nueva.",
        noSecretInAnswer: "La respuesta del servidor no tenía ningún secreto.",
        secretUnreadable:
            "Happy no pudo leer este secreto del servidor. Actualiza Happy y vuelve a intentarlo.",
        secretGone: "Este secreto ya no existe, o no se ha compartido contigo.",
        inlineCardsUnsupported:
            "Este servidor aún no puede guardar tarjetas integradas. Pide al agente una tarjeta nueva.",
        secretUnnamed: "El agente pidió mover un secreto, pero no dijo cuál.",
        daemonTooOld:
            "El Happy Agent de esta máquina aún no puede guardar este formulario. Actualiza Happy Agent y vuelve a intentarlo.",
        noSecretToChange: "No hay ningún secreto que cambiar.",
    },
    conversation: {
        formAnswered: "Formulario respondido.",
        compactHint: "Prueba a ejecutar /compact para reparar esta sesión.",
        failure: "Error",
        compacting: "Compactando el contexto",
        compacted: "Contexto compactado",
    },
    compute: {
        ceilingNeedsLimit:
            "El operador de este ordenador fijó un máximo de {max} agentes a la vez, así que necesita un límite.",
        limitWhole: "El límite es un número entero de agentes, 1 o más.",
        limitRange: "El límite es un número entero de agentes entre 1 y {max}.",
        noInstallCommand: "Happy Cloud no envió un comando de instalación.",
        nameEmpty: "Ponle un nombre al ordenador.",
        alreadyDeleted: "{name} ya se eliminó.",
        cantDelete: "No puedes eliminar este ordenador.",
    },
    panel: {
        terminalNumbered: "Terminal {number}",
        artifact: "Artefacto",
        newTab: "Nueva pestaña",
        browser: "Navegador",
        chatOpenFailed: "No se pudo abrir este chat.",
    },
    cloudOnboarding: {
        chiefStartFailed: "Happy no pudo iniciar tu Chief of Staff.",
        serverTimeout: "Happy no pudo comunicarse con el servidor a tiempo. Inténtalo de nuevo.",
        noEmailShareLink:
            "Este servidor no puede enviar correos. Comparte este enlace en su lugar.",
        noBrowserSignIn: "Este plugin no tiene inicio de sesión en el navegador en este servidor.",
        noBrowserSignInNamed: "{name} no tiene inicio de sesión en el navegador en este servidor.",
    },
    genUiResult: {
        yourComputer: "tu ordenador",
        approvedJoining: "Se aprobó la conexión a {computer}.",
        deniedJoining: "Se denegó la conexión a {computer}.",
        decidingFailed: "No se pudo decidir sobre {computer}.",
        plugin: "Plugin",
        secret: "Secreto",
        failed: "{title} falló.",
        setUp: "{title} está configurado.",
        saved: "{title} está guardado.",
        cloudClosed: "Esta conexión de Happy Cloud está cerrada.",
        approvalUnavailable: "Esta aprobación no está disponible.",
        answerNotTaken: "No se aceptó tu respuesta. Pide al agente que lo intente de nuevo.",
    },
    policies: {
        stale: "Alguien cambió esta política mientras la editabas. Vuelve a cargarla y haz tu cambio de nuevo.",
        unavailable: "Las políticas ya no están disponibles.",
    },
    bridges: {
        portInvalid: select("port", {
            local: "El puerto de este ordenador debe ser un número entre 1 y 65535.",
            localZero: "El puerto de este ordenador debe ser un número entre 0 y 65535.",
            workspace: "El puerto del espacio de trabajo debe ser un número entre 1 y 65535.",
            workspaceZero: "El puerto del espacio de trabajo debe ser un número entre 0 y 65535.",
        }),
        notAvailable: "Esto no está disponible para este espacio de trabajo.",
    },
    payments: {
        subscriptionChanged:
            "Esta suscripción cambió. Revisa los detalles más recientes antes de volver a intentarlo.",
        changeUnconfirmed:
            "Happy no pudo confirmar el cambio. Revisa la suscripción antes de volver a intentarlo.",
        noStripeAddress: "El servidor no dio ninguna dirección de Stripe.",
        topUpInvalid: "Una recarga no puede ser de ese importe.",
        capInvalid: "Un límite es un importe, o vacío para no tener ninguno.",
    },
    files: {
        noComputer: "Esta conversación no tiene ningún ordenador conectado.",
        isFolder: "{name} es una carpeta.",
        noLongerThere: "{name} ya no está ahí.",
        cloudCantSave: "Happy Cloud aún no puede guardar archivos aquí.",
        diffUnavailable: "Las diferencias aún no están disponibles en este servidor.",
    },
    sandboxes: {
        noLongerListed: "{name} ya no aparece en la lista.",
    },
    connections: {
        reorderFailed: "No se pudieron reordenar las conexiones: {error}",
    },
    providerCredentials: {
        noProvider: "El servidor respondió sin proveedor.",
        noModelList: "El servidor respondió sin lista de modelos.",
        serverAnswered: "El servidor respondió {status}.",
        noDeviceList: "El servidor respondió sin lista de dispositivos.",
    },
    serviceTier: {
        fast: "Rápido",
        ultrafast: "Ultrarrápido",
        regular: "Normal",
    },
    agents: {
        deleted: "Agente eliminado",
    },
    formRequests: {
        noLongerWaiting: "Esta solicitud ya no está esperando.",
        onItsWay: "Tu respuesta está en camino.",
        sendFailed: "No se pudo enviar tu respuesta.",
        unreadable: "Happy respondió de una forma que esta app no puede leer.",
    },
    terminal: {
        unavailable: "Los terminales no están disponibles en esta app.",
    },
    shares: {
        cantShare: "No puedes compartir esto.",
        gone: "Ya no está ahí, o no puedes verlo.",
        tooMany: "Ya se ha compartido con demasiadas personas.",
    },
    models: {
        loadFailed: "No se pudieron cargar los modelos de Happy Agent.",
        connectionClosed: "Esta conexión de Happy Agent está cerrada.",
    },
    mediaDocument: {
        unreadable: "No se pudo leer el documento.",
        tooLarge: "Este archivo es demasiado grande para la vista previa. Descárgalo para leerlo.",
    },
    computerSetup: {
        noCommand: "Happy Cloud no envió un comando de configuración.",
        commandExpired: "El comando caducó.",
        cantAdd: "Este servidor no puede añadir ordenadores.",
    },
    devices: {
        unsupported: "Este servidor aún no puede listar tus dispositivos.",
        unreadable: "No se pudieron leer tus dispositivos.",
    },
    subscriptions: {
        unreadable: "Happy no pudo leer las suscripciones.",
        unconfirmed: "Happy no pudo confirmar el cambio de suscripción.",
    },
    genUiForms: {
        unreachable: "No se pudo comunicar con el servidor. Inténtalo de nuevo.",
        sendFailed: "No se pudo enviar. Inténtalo de nuevo.",
        checkAnswer: "Revisa esta respuesta.",
        checkMarked: "Revisa las respuestas marcadas.",
    },
    repositories: {
        credentialForbidden:
            "Tu rol no puede usar esta credencial. Elige otra, o pide a quien la gestiona en Ajustes › Secretos que permita usarla a tu rol.",
        changedMeanwhile:
            "Alguien acaba de cambiar este repositorio. Vuelve a mirarlo e inténtalo de nuevo.",
        checkoutFailed: "No se pudo hacer checkout del repositorio.",
    },
    computerMonitor: {
        unreachable: "No se pudo acceder al ordenador. La conexión se reintenta automáticamente.",
        sampleUnreadable:
            "Happy Cloud envió una muestra que esta versión de Happy no puede leer. Se reintenta automáticamente.",
    },
    pins: {
        limitReached:
            "Una conversación admite como máximo {limit} mensajes fijados. Deja de fijar uno primero.",
    },
    pipelines: {
        versionUnreadable:
            "Esta versión está escrita en un formato que esta app aún no puede leer.",
        runUnreadable: "Happy Cloud respondió con una ejecución que esta app no puede leer.",
        pipelineUnreadable: "Happy Cloud respondió con un pipeline que esta app no puede leer.",
    },
    experiments: {
        inbox: "Bandeja de entrada",
        voice: "Llamadas de voz",
        genuiFormsPreview: "Vista previa de formularios GenUI",
    },
    newTabSend: {
        openFailed: "No se pudo abrir la conversación. Inténtalo de nuevo.",
        gone: "Esa conversación ya no existe.",
        nothingToSend: "No hay nada que enviar.",
        pickChannel: "Elige un canal.",
        pickSomeone: "Elige a alguien.",
        messagingUnavailable: "La mensajería no está disponible en este servidor.",
        notSent: "El mensaje no se envió. Inténtalo de nuevo.",
    },
    messagingAgent: {
        yourAgent: "Tu agente",
        someone: "Alguien",
    },
});
