package server.models.latexnotes

import kotlinx.serialization.Serializable

@Serializable
class ProjectFileJson(
    val title: String,
    val type: String
) {
}