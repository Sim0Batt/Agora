package database.dao

import database.tables.ListeningHistoryTable
import database.tables.SongsTable
import org.jetbrains.exposed.v1.core.dao.id.EntityID
import org.jetbrains.exposed.v1.dao.Entity
import org.jetbrains.exposed.v1.dao.EntityClass

class ListeningHistoryEntity(id: EntityID<String>) : Entity<String>(id) {
    companion object : EntityClass<String, ListeningHistoryEntity>(ListeningHistoryTable)

    var title by ListeningHistoryTable.title
    var author by ListeningHistoryTable.author
    var listened by ListeningHistoryTable.listened
}