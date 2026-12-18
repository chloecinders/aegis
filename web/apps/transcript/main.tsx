import { For, Show, createEffect, createMemo, createSignal, onCleanup, onMount } from "solid-js";
import { render } from "solid-js/web";

import { Account, Footer, Top } from "../../shared/chrome.tsx";
import type { Answer, Header, Rendered, Viewer } from "./api.ts";
import { Refused, messages, meta, viewer } from "./api.ts";
import { Message } from "./components/Message.tsx";

interface Note {
    title: string;
    body?: string;
    back?: string;
}

function refusal(status: number): Note {
    if (status === 401)
        return {
            title: "Sign In Required",
            body: "You do not have the required permissions to read this transcript.",
            back: "/login?next=" + encodeURIComponent(location.pathname),
        };

    if (status === 403)
        return {
            title: "Not Permitted",
            body: "You do not have the required permissions to read this transcript.",
        };

    return { title: "Transcript Not Found" };
}

function Head(props: {
    meta: Header | null;
    viewer: Viewer | null;
    fetched: boolean;
    query: string;
    search: (query: string) => void;
}) {
    const meta = () => props.meta;

    const height = new ResizeObserver(([entry]) =>
        document.documentElement.style.setProperty("--head", `${entry.target.getBoundingClientRect().height}px`),
    );

    onCleanup(() => height.disconnect());

    return (
        <header class="head" ref={(head) => height.observe(head)}>
            <div class="page">
                <Top crumb={<span class="head__kind">Transcript</span>}>
                    <Show when={props.viewer}>{(account) => <Account viewer={account()} />}</Show>
                </Top>

                <div class="band">
                    <h1 class="band__title">{meta()?.title || "Transcript"}</h1>

                    <div class="static">
                        <Show
                            when={meta()}
                            fallback={
                                <Show when={!props.fetched}>
                                    <span class="static__item">Loading</span>
                                </Show>
                            }
                        >
                            {(head) => (
                                <span class="static__item">
                                    Saved <b class="static__value">{new Date(head().created_at).toLocaleString()}</b>
                                </span>
                            )}
                        </Show>
                    </div>

                    <input
                        class="search"
                        type="search"
                        value={props.query}
                        placeholder="Search"
                        onInput={(event) => props.search(event.currentTarget.value)}
                    />
                </div>
            </div>
        </header>
    );
}

function Said(props: { note: Note }) {
    return (
        <div class="note">
            <h2 class="note__title">{props.note.title}</h2>
            <Show when={props.note.body}>
                <p class="note__body">{props.note.body}</p>
            </Show>

            <Show when={props.note.back}>
                {(back) => (
                    <a class="note__link" href={back()}>
                        Sign in with Discord
                    </a>
                )}
            </Show>
        </div>
    );
}

function bottom() {
    scrollTo(0, document.documentElement.scrollHeight);
}

function Transcript() {
    const [head, setHead] = createSignal<Header | null>(null);
    const [account, setAccount] = createSignal<Viewer | null>(null);
    const [note, setNote] = createSignal<Note | null>(null);
    const [fetched, setFetched] = createSignal(false);
    const [feed, setFeed] = createSignal<Rendered[]>([]);
    const [ended, setEnded] = createSignal(false);
    const [loading, setLoading] = createSignal(false);
    const [picked, setPicked] = createSignal<string | null>(null);
    const [query, setQuery] = createSignal("");
    const [linked, setLinked] = createSignal<string | null>(null);

    let before: string | null = null;
    let fetching: Promise<void> | null = null;

    const columns = () => head()?.spans_channels ?? false;

    const channels = createMemo(() => {
        const listed = [...(head()?.channels || [])];
        const known = new Set(listed.map((channel) => channel.id));

        for (const message of feed()) {
            if (known.has(message.channel)) continue;

            known.add(message.channel);
            listed.push({ id: message.channel, name: message.channel });
        }

        return listed;
    });

    const selected = () => picked() ?? feed().at(-1)?.channel ?? null;

    const shown = createMemo(() => {
        const needle = query().trim().toLowerCase();
        if (!needle) return columns() ? feed().filter((message) => message.channel === selected()) : feed();

        return feed().filter((message) => {
            const edits = (message.edits || []).map((edit) => edit.content);

            return [message.content, message.name, message.display ?? "", ...edits].some((text) =>
                text.toLowerCase().includes(needle),
            );
        });
    });

    const grouping = createMemo(() => {
        const placed = new Map<string, boolean>();

        let anchor: Rendered | null = null;

        for (const message of shown()) {
            const grouped =
                anchor !== null &&
                !message.system &&
                !message.reply_to &&
                anchor.author === message.author &&
                anchor.channel === message.channel &&
                new Date(message.at).getTime() - new Date(anchor.at).getTime() < 300000;

            if (!grouped) anchor = message;

            placed.set(message.id, grouped);
        }

        return placed;
    });

    async function load() {
        setLoading(true);

        while (!ended()) {
            let page: Answer;

            try {
                page = await messages(before);
            } catch {
                setNote({ title: "Load Failed" });
                setEnded(true);

                break;
            }

            const height = document.documentElement.scrollHeight;

            setFeed((current) => [...page.messages, ...current]);

            before = page.next;

            setEnded(page.next === null || page.next === undefined);

            scrollTo(0, scrollY + document.documentElement.scrollHeight - height);

            if (document.body.scrollHeight > innerHeight) break;
        }

        setLoading(false);
    }

    function more(): Promise<void> {
        if (ended()) return Promise.resolve();

        if (!fetching) fetching = load().finally(() => (fetching = null));

        return fetching;
    }

    async function reveal(id: string) {
        while (!ended()) await more();

        const target = feed().find((message) => message.id === id);

        if (target) setPicked(target.channel);

        setQuery("");
        setLinked(id);

        if (location.hash !== `#m${id}`) history.pushState(null, "", `#m${id}`);

        document.documentElement.style.setProperty(
            "--head",
            `${document.querySelector(".head")?.getBoundingClientRect().height ?? 0}px`,
        );

        document.getElementById(`m${id}`)?.scrollIntoView();
    }

    async function search(text: string) {
        setQuery(text);

        while (text.trim() && !ended()) await more();

        bottom();
    }

    async function pick(channel: string) {
        setPicked(channel);
        setQuery("");

        if (document.body.scrollHeight <= innerHeight) await more();

        bottom();
    }

    onMount(async () => {
        viewer()
            .then(setAccount)
            .catch(() => setAccount(null));

        let found: Header;

        try {
            found = await meta();
        } catch (failure) {
            setNote(refusal(failure instanceof Refused ? failure.status : 0));
            setFetched(true);

            return;
        }

        setHead(found);
        setFetched(true);

        await more();

        const id = /^#m(\d+)$/.exec(location.hash)?.[1];

        if (id) return reveal(id);

        bottom();
        requestAnimationFrame(bottom);
    });

    const scrolled = () => {
        if (scrollY <= 800) more();
    };

    addEventListener("scroll", scrolled, { passive: true });
    onCleanup(() => removeEventListener("scroll", scrolled));

    const hashed = () => setLinked(/^#m(\d+)$/.exec(location.hash)?.[1] ?? null);

    addEventListener("hashchange", hashed);
    onCleanup(() => removeEventListener("hashchange", hashed));

    createEffect(() => {
        const title = head()?.title;

        if (title) document.title = "Transcript - " + title;
    });

    return (
        <div class="transcript">
            <div class="slab" />

            <Head meta={head()} viewer={account()} fetched={fetched()} query={query()} search={search} />

            <main class="page">
                <Show when={loading()}>
                    <div class="status">Loading</div>
                </Show>

                <Show when={note()}>{(said) => <Said note={said()} />}</Show>

                <div class={columns() ? "transcript__body transcript__body--columns" : "transcript__body"}>
                    <Show when={columns()}>
                        <nav class="channels">
                            <For each={channels()}>
                                {(channel) => (
                                    <button
                                        class={
                                            channel.id === selected() && !query().trim()
                                                ? "channels__channel channels__channel--on"
                                                : "channels__channel"
                                        }
                                        onClick={() => pick(channel.id)}
                                    >
                                        #{channel.name}
                                    </button>
                                )}
                            </For>
                        </nav>
                    </Show>

                    <div class="transcript__feed">
                        <For each={shown()}>
                            {(message) => (
                                <Message
                                    message={message}
                                    grouped={grouping().get(message.id)}
                                    jumpable={head()?.jumpable}
                                    reveal={reveal}
                                    linked={message.id === linked()}
                                    open={query().trim() ? reveal : undefined}
                                />
                            )}
                        </For>
                    </div>
                </div>
            </main>

            <Footer class="page transcript__footer" />
        </div>
    );
}

const root = document.getElementById("app");

if (!root) throw new Error("no #app found");

render(Transcript, root);
