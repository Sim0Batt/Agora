package database.tables

import org.jetbrains.exposed.v1.core.Column
import org.jetbrains.exposed.v1.core.Table.PrimaryKey
import org.jetbrains.exposed.v1.core.dao.id.EntityID
import org.jetbrains.exposed.v1.core.dao.id.IdTable
import org.jetbrains.exposed.v1.core.dao.id.IntIdTable

object LatexProjectsTable: IdTable<String>("latex_projects") {
    override val id: Column<EntityID<String>> = varchar("id", 36).entityId()
    override val primaryKey: PrimaryKey = PrimaryKey(id)
    val title = varchar("title", 100)
    val mainFile = text("main_file")
    val folder = text("folder")
}