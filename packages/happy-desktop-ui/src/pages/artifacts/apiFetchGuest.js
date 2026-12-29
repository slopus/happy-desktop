// The page's end of spaceFrameBridge, for documents that reach their API only
// through a private port. Prepended to a guest's bootstrap, inside its scope.
function apiFetchConnect(host) {
    // One pull across the port per chunk, including for the SDK's open-ended
    // event streams. Cancelling a reader and aborting a fetch both stop I/O.
    function apiFetch(input, signal) {
        return new Promise((resolve, reject) => {
            const { port1: reply, port2 } = new MessageChannel();
            let controller;
            let pulled;
            function finish() {
                signal.removeEventListener("abort", abort);
                reply.onmessage = null;
                reply.close();
                pulled?.();
            }
            function cancel() {
                reply.postMessage("cancel");
                finish();
            }
            function abort() {
                cancel();
                if (controller) controller.error(signal.reason);
                else reject(signal.reason);
            }
            signal.addEventListener("abort", abort, { once: true });
            reply.onmessage = ({ data }) => {
                if (data === "error") {
                    const error = new TypeError("Failed to fetch");
                    if (controller) controller.error(error);
                    else reject(error);
                    finish();
                } else if (data === "end") {
                    controller.close();
                    finish();
                } else if (data instanceof Uint8Array) {
                    controller.enqueue(data);
                    pulled();
                } else {
                    const body = data.body
                        ? new ReadableStream({
                              start(stream) {
                                  controller = stream;
                              },
                              pull() {
                                  return new Promise((ready) => {
                                      pulled = ready;
                                      reply.postMessage("pull");
                                  });
                              },
                              cancel,
                          })
                        : null;
                    resolve(new Response(body, { status: data.status, headers: data.headers }));
                    if (!body) finish();
                }
            };
            host.postMessage(input, input.body ? [port2, input.body.buffer] : [port2]);
        });
    }
    return apiFetch;
}
