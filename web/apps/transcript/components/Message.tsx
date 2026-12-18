import { For, Match, Show, Switch, createSignal } from "solid-js";

import type { Rendered } from "../api.ts";
import { GUILD } from "../api.ts";

function Attachment(props: { url: string }) {
    const [broken, setBroken] = createSignal(false);
    const image = () => /\.(png|jpe?g|gif|webp|bmp)(\?|$)/i.test(props.url);

    return (
        <Switch>
            <Match when={broken()}>
                <span class="message__lost">Image unavailable</span>
            </Match>

            <Match when={image()}>
                <a class="message__file message__file--shot" href={props.url} rel="noreferrer">
                    <img
                        class="message__image"
                        loading="lazy"
                        src={props.url}
                        alt=""
                        onError={() => setBroken(true)}
                    />
                </a>
            </Match>

            <Match when={!image()}>
                <a class="message__file" href={props.url} rel="noreferrer">
                    Attachment
                </a>
            </Match>
        </Switch>
    );
}

function clock(at: string) {
    return new Date(at).toLocaleTimeString(undefined, {
        hour: "2-digit",
        minute: "2-digit",
        hour12: false,
    });
}

export function Message(props: {
    message: Rendered;
    grouped?: boolean;
    jumpable?: boolean;
    reveal: (id: string) => Promise<void>;
    open?: (id: string) => Promise<void>;
    linked?: boolean;
}) {
    const message = () => props.message;
    const gone = () => message().removed;

    const files = () => message().files || [];
    const edits = () => message().edits || [];
    const path = () => `/channels/${GUILD}/${message().channel}/${message().id}`;
    const jump = () => `https://discord.com${path()}`;
    const link = () => `${location.origin}${location.pathname}#m${message().id}`;
    const [copied, setCopied] = createSignal<string | null>(null);
    const [chosen, setChosen] = createSignal(false);

    const copy = async (event: MouseEvent, text: string) => {
        if (!navigator.clipboard) return;

        event.preventDefault();

        try {
            await navigator.clipboard.writeText(text);
        } catch (failure) {
            return;
        }

        setCopied(text);
        setTimeout(() => setCopied(null), 1400);
    };

    const choose = (event: MouseEvent) => {
        if ((event.target as Element).closest("a")) return;

        if (props.open) return props.open(message().id);

        if (matchMedia("(hover: none)").matches) setChosen(!chosen());
    };

    const reveal = async (event: MouseEvent) => {
        const target = String(message().reply_to);

        if (document.getElementById(`m${target}`)) return;

        event.preventDefault();

        await props.reveal(target);
    };

    return (
        <div
            classList={{
                message: true,
                "message--gone": gone(),
                "message--found": !!props.open,
                "message--chosen": chosen(),
                "message--linked": props.linked,
                "message--replying": !!message().reply_to,
            }}
            id={`m${message().id}`}
            onClick={choose}
        >
            <Show when={!props.grouped} fallback={<span class="message__stamp">{clock(message().at)}</span>}>
                <Show when={message().avatar} fallback={<div class="message__avatar" />}>
                    <img class="message__avatar" loading="lazy" src={message().avatar ?? undefined} alt="" />
                </Show>
            </Show>

            <div class="message__body">
                <Show when={message().reply_to}>
                    <Show when={message().reply} fallback={<span class="message__reply">Replied</span>}>
                        {(reply) => (
                            <a
                                class="message__reply message__reply--open"
                                href={`#m${message().reply_to}`}
                                onClick={reveal}
                            >
                                <Show when={reply().avatar} fallback={<span class="message__reply-avatar" />}>
                                    <img
                                        class="message__reply-avatar"
                                        loading="lazy"
                                        src={reply().avatar ?? undefined}
                                        alt=""
                                    />
                                </Show>

                                <span class="message__reply-author">@{reply().display || reply().name}</span>
                                <span class="message__reply-text">{reply().content}</span>
                            </a>
                        )}
                    </Show>
                </Show>

                <Show when={!props.grouped}>
                    <div>
                        <span class="message__author">{message().display || message().name}</span>
                        <span class="message__time">{new Date(message().at).toLocaleString()}</span>

                        <Show when={message().system}>
                            <span class="message__tag">System</span>
                        </Show>
                    </div>
                </Show>

                <div class="message__text">{message().content}</div>

                <For each={edits()}>
                    {(edit) => (
                        <div class="message__edit">
                            <span class="message__edited">Edited {clock(edit.at)}</span>
                            <div class="message__text">{edit.content}</div>
                        </div>
                    )}
                </For>

                <Show when={files().length > 0}>
                    <div class="message__files">
                        <For each={files()}>{(url) => <Attachment url={url} />}</For>
                    </div>
                </Show>

                <div class="message__acts">
                    <a class="message__act" href={link()} onClick={(event) => copy(event, link())}>
                        {copied() === link() ? "Copied" : "Copy Transcript Link"}
                    </a>

                    <Show when={!gone() && props.jumpable}>
                        <a class="message__act" href={`discord://-${path()}`}>
                            Open Discord
                        </a>

                        <a class="message__act" href={jump()} target="_blank" rel="noreferrer">
                            Open Web
                        </a>

                        <a
                            class="message__act"
                            href={jump()}
                            rel="noreferrer"
                            onClick={(event) => copy(event, jump())}
                        >
                            {copied() === jump() ? "Copied" : "Copy Link"}
                        </a>
                    </Show>
                </div>
            </div>
        </div>
    );
}
