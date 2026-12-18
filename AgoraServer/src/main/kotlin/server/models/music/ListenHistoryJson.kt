package server.models.music

import kotlinx.serialization.Serializable

@Serializable
class ListenHistoryJson(
    val title: String,
    val author: String,
    val listened: Int
) {
}