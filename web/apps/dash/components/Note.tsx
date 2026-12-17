import { Switch, Match } from "solid-js";
import type { JSX } from "solid-js";

import { signIn } from "../api.ts";
import type { Refusal } from "../api.ts";

export function Note(props: { headline: string; bad?: boolean; children?: JSX.Element }) {
    return (
        <div class={props.bad ? "note note--bad" : "note"}>
            <h2 class="note__title">{props.headline}</h2>
            {props.children}
        </div>
    );
}

export function Explain(props: { error?: Refusal }) {
    return (
        <Switch fallback={<Note headline="Unreadable Response" bad />}>
            <Match when={props.error === "anonymous"}>
                <Note headline="Signed Out">
                    <p class="note__body">
                        <a class="dashboard__button" href={signIn()}>
                            Sign in with Discord
                        </a>
                    </p>
                </Note>
            </Match>

            <Match when={props.error === "forbidden"}>
                <Note headline="Missing Manage Server" bad />
            </Match>

            <Match when={props.error === "absent"}>
                <Note headline="Aegis Not in This Server" bad />
            </Match>

            <Match when={props.error === "unreachable"}>
                <Note headline="Bot Unreachable" bad>
                    <p class="note__body">No changes saved</p>
                </Note>
            </Match>
        </Switch>
    );
}
