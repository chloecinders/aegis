use std::borrow::Cow;
use std::sync::Arc;

use crate::command::error::Result;
use crate::domain::Snowflake;
use crate::features::automod::enforce::{Enforced, enforce};
use crate::features::automod::eval::Hit;
use crate::features::automod::images::Images;
use crate::features::automod::rule::{self, Measure, Rule, Source};
use crate::features::automod::subject::{Fixed, record_of, wielded};
use crate::features::automod::{cache, eval, sources};
use crate::platform::discord::dispatch::MessageCx;
use crate::platform::ocr;
use crate::platform::text::fuzzy::Haystack;

pub async fn screen(cx: &MessageCx) -> Result<()> {
    let guild = cx.msg.guild_id.map(|guild| guild.get()).unwrap_or_default();
    let enabled = cx.app.rules.enabled(&cx.app.pool, guild).await?;
    let images = sources::readable(cx.msg.attachments.iter());

    screen_rules(cx, &enabled, guild, &cache::wanted(&enabled), images).await
}

pub async fn screen_added_images(cx: &MessageCx) -> Result<()> {
    let before = cx
        .app
        .recent
        .peek(cx.msg.channel_id.get(), cx.msg.id.get());
    let added = sources::readable(cx.msg.attachments.iter().filter(|attachment| {
        before.as_ref().is_none_or(|before| {
            !before.attachments.iter().any(|known| {
                known.url.split('?').next() == attachment.url.split('?').next()
            })
        })
    }));

    if added.is_empty() {
        return Ok(());
    }

    let guild = cx.msg.guild_id.map(|guild| guild.get()).unwrap_or_default();
    let enabled = cx.app.rules.enabled(&cx.app.pool, guild).await?;
    let reading: cache::Enabled = Arc::new(
        cache::reading(&enabled, Source::Image)
            .into_iter()
            .cloned()
            .collect(),
    );

    screen_rules(cx, &reading, guild, &[], added).await
}

pub async fn screen_embeds(cx: &MessageCx) -> Result<()> {
    if sources::animated_embeds(&cx.msg) == 0 {
        return Ok(());
    }

    let guild = cx.msg.guild_id.map(|guild| guild.get()).unwrap_or_default();
    let enabled = cx.app.rules.enabled(&cx.app.pool, guild).await?;
    let counting: cache::Enabled = Arc::new(
        enabled
            .iter()
            .filter(|rule| {
                rule.body
                    .conditions
                    .iter()
                    .any(|condition| condition.measure == Measure::Animated)
            })
            .cloned()
            .collect(),
    );

    let images = sources::readable(cx.msg.attachments.iter());

    screen_rules(cx, &counting, guild, &cache::wanted(&counting), images).await
}

async fn screen_rules(
    cx: &MessageCx,
    enabled: &cache::Enabled,
    guild: Snowflake,
    wanted: &[Source],
    images: Vec<sources::Readable>,
) -> Result<()> {
    if enabled.is_empty() {
        return Ok(());
    }

    let counts = sources::counts(&cx.msg, sources::needs(enabled));
    let roles: Vec<Snowflake> = cx
        .msg
        .member
        .as_ref()
        .map(|member| member.roles.iter().map(|role| role.get()).collect())
        .unwrap_or_default();
    let age = rule::account_age(*cx.msg.author.id.created_at());
    let record = record_of(&cx.app, enabled.iter(), guild, cx.msg.author.id.get()).await?;
    let permissions = wielded(&cx.ctx, enabled.iter(), guild, cx.msg.author.id, &roles).await?;
    let mut hits: Vec<Hit> = Vec::new();

    let fixed = Fixed {
        channel: cx.msg.channel_id.get(),
        user: cx.msg.author.id.get(),
        roles: &roles,
        permissions,
        age,
        counts,
        record: record.as_ref(),
    };

    for source in wanted.iter().filter(|source| !source.is_expensive()) {
        let read = match source {
            Source::Message => Some(Cow::Borrowed("")),
            _ => sources::text(&cx.msg, *source),
        };

        let Some(text) = read else {
            continue;
        };

        collect(
            enabled,
            &fixed.observed(*source, Haystack::new(&text)),
            &mut hits,
        );
    }

    let mut enforced = Enforced::default();

    enforce(cx, enabled, &hits, &mut enforced).await;

    if !ocr::available() || !should_read(enabled, &hits) {
        return Ok(());
    }

    let Some(mut images) = Images::open(cx, enabled, images) else {
        return Ok(());
    };

    while let Some(text) = images.next().await {
        collect(
            enabled,
            &fixed.observed(Source::Image, Haystack::new(&text)),
            &mut hits,
        );

        enforce(cx, enabled, &hits, &mut enforced).await;

        if !should_read(enabled, &hits) {
            break;
        }
    }

    Ok(())
}

fn should_read(enabled: &[Rule], hits: &[Hit]) -> bool {
    enabled
        .iter()
        .filter(|rule| rule.body.has_source(Source::Image))
        .any(|rule| !hits.iter().any(|hit| hit.rule == rule.id))
}

fn collect(rules: &[Rule], observed: &eval::Observed, hits: &mut Vec<Hit>) {
    for rule in rules {
        if hits.iter().any(|hit| hit.rule == rule.id) {
            continue;
        }

        if let Ok(hit) = eval::evaluate(rule, observed) {
            hits.push(hit);
        }
    }
}
