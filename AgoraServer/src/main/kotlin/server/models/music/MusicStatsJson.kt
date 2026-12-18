package server.models.music

import kotlinx.serialization.SerialName
import kotlinx.serialization.Serializable

@Serializable
class MusicStatsJson(
    @SerialName("most_listened_song") val mostListenedSong: String,
    @SerialName("most_listened_artist") val mostListenedArtist: String,
    @SerialName("num_songs_listened") val numSongsListened: Int,
    val listened: Int
)