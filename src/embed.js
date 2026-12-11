const YOUTUBE_ID = /^[A-Za-z0-9_-]{6,32}$/;
const TWITCH_CHANNEL = /^[A-Za-z0-9_]{2,25}$/;
const MIXCLOUD_FEED = /^\/[A-Za-z0-9_-]{1,80}\/[A-Za-z0-9_-]{1,120}\/$/;

export function chatKind(show) {
  if (!show) {
    return "station";
  }
  if (show.platform === "twitch" && TWITCH_CHANNEL.test(show.twitchChannel || "")) {
    return "twitch";
  }
  if (show.platform === "youtube" && YOUTUBE_ID.test(show.youtubeVideoId || "")) {
    return "youtube";
  }
  return "station";
}

export function playerUrl(show) {
  const host = location.hostname;
  if (!show) {
    return "";
  }
  if (show.platform === "youtube" && YOUTUBE_ID.test(show.youtubeVideoId || "")) {
    return `https://www.youtube.com/embed/${show.youtubeVideoId}?rel=0`;
  }
  if (show.platform === "twitch" && TWITCH_CHANNEL.test(show.twitchChannel || "")) {
    return `https://player.twitch.tv/?channel=${encodeURIComponent(show.twitchChannel)}&parent=${encodeURIComponent(host)}`;
  }
  if (show.platform === "mixcloud" && MIXCLOUD_FEED.test(show.mixcloudFeed || "")) {
    return `https://www.mixcloud.com/widget/iframe/?hide_cover=1&light=0&feed=${encodeURIComponent(show.mixcloudFeed)}`;
  }
  return "";
}

export function chatUrl(show) {
  const host = location.hostname;
  if (chatKind(show) === "twitch") {
    return `https://www.twitch.tv/embed/${encodeURIComponent(show.twitchChannel)}/chat?parent=${encodeURIComponent(host)}&darkpopout`;
  }
  if (chatKind(show) === "youtube") {
    return `https://www.youtube.com/live_chat?v=${encodeURIComponent(show.youtubeVideoId)}&embed_domain=${encodeURIComponent(host)}`;
  }
  return "";
}

export function sourceFields(platform, raw) {
  const value = String(raw || "").trim();
  if (platform === "youtube") {
    let id = value;
    id = id.replace(/^https?:\/\/(www\.)?youtube\.com\/watch\?v=/, "");
    id = id.replace(/^https?:\/\/youtu\.be\//, "");
    id = id.split(/[?&/]/)[0];
    if (!YOUTUBE_ID.test(id)) {
      throw new Error("Enter a YouTube video ID, like VPBc1316Tro.");
    }
    return { platform, youtubeVideoId: id, twitchChannel: "", mixcloudFeed: "" };
  }
  if (platform === "twitch") {
    const channel = value.replace(/^https?:\/\/(www\.)?twitch\.tv\//, "").split(/[/?]/)[0];
    if (!TWITCH_CHANNEL.test(channel)) {
      throw new Error("Enter a Twitch channel name.");
    }
    return { platform, youtubeVideoId: "", twitchChannel: channel, mixcloudFeed: "" };
  }
  if (platform === "mixcloud") {
    let feed = value.replace(/^https?:\/\/(www\.)?mixcloud\.com/, "");
    if (!feed.startsWith("/")) {
      feed = `/${feed}`;
    }
    if (!feed.endsWith("/")) {
      feed = `${feed}/`;
    }
    if (!MIXCLOUD_FEED.test(feed)) {
      throw new Error("Enter a Mixcloud path like /artist/mix-name/.");
    }
    return { platform, youtubeVideoId: "", twitchChannel: "", mixcloudFeed: feed };
  }
  throw new Error("Pick YouTube, Twitch, or Mixcloud.");
}
