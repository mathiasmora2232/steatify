export interface SteamPlayer {
  steamid: string;
  personaname: string;
  avatarfull: string;
  profileurl: string;
  loccountrycode?: string;
  timecreated?: number; // unix seconds — account creation
}

export interface SteamOwnedGame {
  appid: number;
  name?: string;
  playtime_forever: number; // minutes
  playtime_2weeks?: number; // minutes
  img_icon_url?: string; // hash → media url
  rtime_last_played?: number; // unix seconds
}

export interface SteamNewsApiItem {
  gid: string;
  title: string;
  url?: string;
  is_external_url?: boolean;
  author?: string;
  contents?: string;
  feedlabel?: string;
  feedname?: string;
  feed_type?: number;
  date: number; // unix seconds
  appid: number;
  tags?: string[];
}
