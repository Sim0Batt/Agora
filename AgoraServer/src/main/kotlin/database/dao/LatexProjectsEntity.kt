package database.dao

import database.tables.LatexProjectsTable
import database.tables.ListeningHistoryTable
import database.tables.SongsTable
import org.jetbrains.exposed.v1.core.dao.id.EntityID
import org.jetbrains.exposed.v1.dao.Entity
import org.jetbrains.exposed.v1.dao.EntityClass

class LatexProjectsEntity(id: EntityID<String>) : Entity<String>(id) {
    companion object : EntityClass<String, LatexProjectsEntity>(LatexProjectsTable)

    var title by LatexProjectsTable.title
    var mainFile by LatexProjectsTable.mainFile
    var folder by LatexProjectsTable.folder
}