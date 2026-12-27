package server.models.latexnotes

import kotlinx.serialization.Serializable

@Serializable
class LatexProjectInfoJson(
    val title: String,
    val main: String,
    val id: String
)