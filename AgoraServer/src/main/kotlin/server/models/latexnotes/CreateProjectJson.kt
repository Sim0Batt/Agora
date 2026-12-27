package server.models.latexnotes

import kotlinx.serialization.Serializable

@Serializable
class CreateProjectJson(
    val title: String
) {
}