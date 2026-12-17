import { Match, Switch } from "solid-js";

import type { Refusal } from "../../api.ts";

export function RefusalNotice(props: { error: Refusal | null; kept?: boolean }) {
    const signIn = () => "/login?next=" + encodeURIComponent(location.pathname + location.search);

    return (
        <Switch
            fallback={
                <div class="notice notice--bad">
                    <h2 class="notice__title">Bot Unreachable</h2>
                    <p class="notice__body">No changes saved</p>
                </div>
            }>
            <Match when={props.error === "anonymous"}>
                <div class="notice">
                    <h2 class="notice__title">Signed Out</h2>
                    <p class="notice__body">
                        <a class="editor__button" href={signIn()}>
                            Sign in with Discord
                        </a>
                    </p>
                </div>
            </Match>

            <Match when={props.error === "forbidden" && props.kept}>
                <div class="notice notice--bad">
                    <h2 class="notice__title">Missing Access</h2>
                    <p class="notice__body">Managed rules can only be written by bot developers</p>
                </div>
            </Match>

            <Match when={props.error === "forbidden"}>
                <div class="notice notice--bad">
                    <h2 class="notice__title">Missing Manage Server</h2>
                </div>
            </Match>

            <Match when={props.error === "absent"}>
                <div class="notice notice--bad">
                    <h2 class="notice__title">Aegis Not in This Server</h2>
                </div>
            </Match>
        </Switch>
    );
}
