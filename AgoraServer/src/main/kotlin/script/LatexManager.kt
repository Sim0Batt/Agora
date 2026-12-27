package script

import configuration.LatexConfiguration
import database.QueryManager
import database.tables.LatexNotesTable
import database.tables.LatexProjectsTable
import io.ktor.http.content.MultiPartData
import io.ktor.http.content.PartData
import io.ktor.http.content.forEachPart
import io.ktor.http.content.streamProvider
import kotlinx.datetime.LocalDate
import org.jetbrains.exposed.v1.core.eq
import org.jetbrains.exposed.v1.jdbc.Database
import org.jetbrains.exposed.v1.jdbc.deleteWhere
import org.jetbrains.exposed.v1.jdbc.insert
import org.jetbrains.exposed.v1.jdbc.selectAll
import org.jetbrains.exposed.v1.jdbc.transactions.transaction
import org.jetbrains.exposed.v1.jdbc.update
import server.models.latexnotes.CreateProjectJson
import server.models.latexnotes.LatexNoteJson
import server.models.latexnotes.LatexProjectInfoJson
import server.models.latexnotes.ProjectFileJson
import java.io.File
import java.util.UUID
import java.util.concurrent.TimeUnit

class LatexManager(val connection: Database, val latexConf: LatexConfiguration, val logger: LoggerWriter) {
    private val queryManager = QueryManager(connection, logger)

    fun saveLatexFile(noteId: Int): String{
        try{
            logger.info("Started .tex file creation")
            val content: String = queryManager.getLatexNoteContent(noteId)

            val noteInfo = queryManager.getLatexNotesTitles().filter {
                it.id == noteId
            }[0]

            val filePath = "${latexConf.cachePath}/${noteInfo.title}.tex"

            val latexFile = File(filePath)
            latexFile.createNewFile()
            latexFile.writeText(content)

            logger.info("Latex file saved")

            return filePath
        }catch (e: Exception){
            throw Exception("Error during file creation ${e.message}: ${e.stackTraceToString()}")
        }
    }


    fun generatePdf(filePath: String): File{
        try{
            logger.info("Generating pdf")

            val documentTitle = File(filePath).nameWithoutExtension
            val pdfOutputDir = File(latexConf.pdfPath)
            if (!pdfOutputDir.exists()) {
                pdfOutputDir.mkdirs()
            }

            val pdfFile = File(pdfOutputDir, "$documentTitle.pdf")
            if (pdfFile.exists()) {
                pdfFile.delete()
            }

            val process = ProcessBuilder(
                latexConf.engine,
                "-interaction=nonstopmode",
                "-halt-on-error",
                "-output-directory", pdfOutputDir.absolutePath,
                filePath
            ).start()

            val finished = process.waitFor(180, TimeUnit.SECONDS)
            if (!finished) {
                process.destroyForcibly()
                process.waitFor(5, TimeUnit.SECONDS)
                throw Exception("Latex compile timed out")
            }

            val stdout = process.inputStream.bufferedReader().readText()
            val stderr = process.errorStream.bufferedReader().readText()

            if (pdfFile.exists() && pdfFile.length() > 0L) {
                if (process.exitValue() != 0) {
                    logger.info(
                        "pdflatex returned non-zero but produced a PDF. " +
                                "exit=${process.exitValue()}\n$stdout\n$stderr"
                    )
                }
                return pdfFile
            }

            logger.error("Error during latex compile:\n$stdout\n$stderr")
            throw Exception("Latex compile failed: \n$stdout\n$stderr\"")
        }catch (e: Exception){
            println(e.message)
            throw e
        }
    }


    suspend fun saveImages(multiPartData: MultiPartData){
        try{
            var title: String? = null
            val allowedExtensions = setOf("jpg", "png", "img", "jpeg")
            val pendingFiles = mutableListOf<Pair<String, ByteArray>>()

            multiPartData.forEachPart { part ->
                when (part) {
                    is PartData.FormItem -> {
                        if (part.name == "title") {
                            title = part.value.trim()
                        }
                    }

                    is PartData.FileItem -> {
                        val originalName = part.originalFileName ?: ""
                        val extension = originalName.substringAfterLast('.', "").lowercase()

                        if (extension in allowedExtensions && originalName.isNotBlank()) {
                            @Suppress("DEPRECATION")
                            val fileBytes = part.streamProvider().use { it.readBytes() }
                            pendingFiles += originalName to fileBytes
                        }
                    }

                    else -> Unit
                }

                part.dispose()
            }

            val imagesDir = File("${latexConf.imgPath}/$title/")
            if (!imagesDir.exists()) {
                imagesDir.mkdirs()
            }

            pendingFiles.forEach { fileData ->
                val (originalName, fileBytes) = fileData
                val destination = File(imagesDir, originalName)
                destination.writeBytes(fileBytes)
            }

            logger.info("Images saved")
        }catch (e: Exception){
            throw Exception("Error during images save ${e.message}: ${e.stackTraceToString()}")
        }
    }

    fun getSavedImages(title: String): List<String>{
        try {
            val imgsDir = File("${latexConf.imgPath}/$title")
            val filesList = mutableListOf<String>()
            imgsDir.listFiles().forEach {
                filesList.add(it.name)
            }

            return filesList
        }catch (e: Exception){
            throw Exception("Error during images retrieve ${e.message}: ${e.stackTraceToString()}")
        }
    }

    fun deleteLatexNote(title: String){
        try {
            transaction(connection){
                LatexNotesTable.deleteWhere {
                    LatexNotesTable.title eq title
                }
            }
            File(latexConf.cachePath + "/${title}.tex").delete()
            File(latexConf.pdfPath + "/${title}.pdf").delete()
            File(latexConf.imgPath + "/$title").deleteRecursively()
        }catch (e: Exception){
            throw Exception("Error while deleting note $title ${e.message}: ${e.stackTraceToString()}")
        }
    }

    fun createLatexProject(title: String): String{
        try {
            val id = transaction(connection){
                LatexProjectsTable.insert {
                    it[LatexProjectsTable.id] = UUID.randomUUID().toString()
                    it[LatexProjectsTable.title] = title
                    it[LatexProjectsTable.folder] = latexConf.projectsPath + title.replace(" ", "_")
                    it[LatexProjectsTable.mainFile] = latexConf.projectsPath + title.replace(" ", "_") + "/main.tex"
                }[LatexProjectsTable.id]
            }
            File(latexConf.projectsPath + title.replace(" ", "_")).mkdir()
            File(latexConf.projectsPath + title.replace(" ", "_") + "/main.tex").createNewFile()
            File(latexConf.projectsPath + title.replace(" ", "_") + "/main.tex").writeText("""
\documentclass{article}
\usepackage{graphicx} % Required for inserting images
\usepackage{geometry}
\usepackage{subcaption}
\geometry{a4paper, top=1 cm, bottom=1.5cm, left=1.5cm, right=2cm, bindingoffset=5mm}
\newenvironment{sistema}% 
{\left\lbrace\begin{array}{@{}l@{}}}% 
{\end{array}\right.} 
\usepackage{hyperref}
\usepackage{color}
\usepackage{amssymb}
\usepackage{amsmath}
\usepackage{textcomp}
\hypersetup{
    colorlinks=true, 
    linktoc=all,     
    linkcolor=black,  
}
\DeclareMathSizes{11}{11}{11}{11}
\definecolor{dkgreen}{rgb}{0,0.6,0}
\definecolor{gray}{rgb}{0.5,0.5,0.5}
\definecolor{mauve}{rgb}{0.58,0,0.82}
\usepackage{xcolor}
\colorlet{keyword}{blue!100!black!80}
\colorlet{comment}{green!90!black!90}
\usepackage{listings}

\lstdefinelanguage{C}{
  morekeywords={
    void, int, int64, while, for
  },
  morecomment=[l]--
}
\lstdefinestyle{c}{
  language     = C,
  basicstyle   = \ttfamily,
  keywordstyle = [1]\color{keyword}\bfseries,
  keywordstyle = [2]\color{STD}\bfseries,
  commentstyle = \color{comment}
}
  
  


\title{Titolo}
\author{AUTHOR\_NAME}
\date{${java.time.LocalDate.now()}}

\begin{document}

\maketitle
\tableofcontents
\pagebreak

\section{Introduction}

\end{document}
""".trimIndent()
            )

            return id.value
        }catch (e: Exception){
            throw Exception("Error while creating latex project $title ${e.message}: ${e.stackTraceToString()}")
        }
    }

    fun getProjectsFiles(id: String): List<ProjectFileJson>{
        try {
            val projectPath = transaction(connection){
                LatexProjectsTable.selectAll().where {
                    LatexProjectsTable.id eq id
                }.first()[LatexProjectsTable.folder]
            }
            val tmp = mutableListOf<ProjectFileJson>()
            File(projectPath).listFiles()!!.forEach { file: File ->
                tmp.add(
                    ProjectFileJson(
                        file.name,
                        file.extension
                    )
                )
            }

            return tmp
        }catch (e: Exception){
            throw Exception("Error while listing the files for project $id ${e.message}: ${e.stackTraceToString()}")
        }
    }

    fun addFileToProject(fileJson: ProjectFileJson, id: String){
        try {
            val projectPath = transaction(connection){
                LatexProjectsTable.selectAll().where {
                    LatexProjectsTable.id eq id
                }.first()[LatexProjectsTable.folder]
            }
            require(
                fileJson.title.isNotBlank() &&
                    !fileJson.title.contains('/') &&
                    !fileJson.title.contains('\\') &&
                    fileJson.title != "." &&
                    fileJson.title != ".." &&
                    fileJson.type.isNotBlank() &&
                    !fileJson.type.contains('/') &&
                    !fileJson.type.contains('\\')
            ) { "Invalid project filename" }
            if (!File(projectPath, "${fileJson.title}.${fileJson.type}").createNewFile()) {
                throw IllegalStateException("Project file already exists")
            }
        }catch (e: Exception){
            throw Exception("Error while creating a new file for project $id ${e.message}: ${e.stackTraceToString()}")
        }
    }

    fun selectMainFile(fileJson: ProjectFileJson, id: String){
        try {
            transaction(connection){
                val projectPath = LatexProjectsTable.selectAll().where {
                    LatexProjectsTable.id eq id
                }.first()[LatexProjectsTable.folder]

                LatexProjectsTable.update({ LatexProjectsTable.id eq id}){
                    it[LatexProjectsTable.mainFile] = projectPath + "/" + fileJson.title
                }
            }
        }catch (e: Exception){
            throw Exception("Error while selecting the main file ${e.message}: ${e.stackTraceToString()}")
        }
    }

    suspend fun addFileToProject(multiPartData: MultiPartData){
        try {
            var projectId: String? = null
            val pendingFiles = mutableListOf<Pair<String, ByteArray>>()

            multiPartData.forEachPart { part ->
                try {
                    when (part) {
                        is PartData.FormItem -> {
                            if (part.name == "id" || part.name == "projectId") {
                                projectId = part.value.trim()
                            }
                        }

                        is PartData.FileItem -> {
                            val originalName = part.originalFileName
                                ?: throw IllegalArgumentException("Uploaded file has no filename")
                            require(
                                originalName.isNotBlank() &&
                                    !originalName.contains('/') &&
                                    !originalName.contains('\\') &&
                                    originalName != "." &&
                                    originalName != ".."
                            ) { "Invalid uploaded filename" }

                            @Suppress("DEPRECATION")
                            val fileBytes = part.streamProvider().use { it.readBytes() }
                            pendingFiles += originalName to fileBytes
                        }

                        else -> Unit
                    }
                } finally {
                    part.dispose()
                }
            }

            val id = projectId?.takeIf { it.isNotBlank() }
                ?: throw IllegalArgumentException("Multipart field 'id' is required")
            require(pendingFiles.isNotEmpty()) { "Multipart file is required" }

            val projectPath = transaction(connection) {
                LatexProjectsTable.selectAll().where {
                    LatexProjectsTable.id eq id
                }.first()[LatexProjectsTable.folder]
            }
            val projectDirectory = File(projectPath)
            if (!projectDirectory.exists() && !projectDirectory.mkdirs()) {
                throw IllegalStateException("Unable to create project directory")
            }

            pendingFiles.forEach { (fileName, fileBytes) ->
                File(projectDirectory, fileName).writeBytes(fileBytes)
            }

            logger.info("Project files saved")
        }catch (e: Exception){
            throw Exception("Error while adding a file to project ${e.message}: ${e.stackTraceToString()}")
        }
    }

    fun compileProject(id: String): File{
        try {
            logger.info("Generating PDF for project $id")

            val projectInfo = transaction(connection) {
                val project = LatexProjectsTable.selectAll().where {
                    LatexProjectsTable.id eq id
                }.first()
                project[LatexProjectsTable.folder] to project[LatexProjectsTable.mainFile]
            }
            val projectDirectory = File(projectInfo.first)
            val mainFileName = File(projectInfo.second).name
            require(mainFileName.isNotBlank()) { "Project $id has no main file selected" }
            require(
                !mainFileName.contains('/') &&
                    !mainFileName.contains('\\') &&
                    mainFileName != "." &&
                    mainFileName != ".."
            ) { "Project main file name is invalid" }

            val mainFile = File(projectDirectory, mainFileName)
            require(projectDirectory.isDirectory) { "Project directory does not exist" }
            require(mainFile.isFile) { "Project main file does not exist: $mainFileName" }

            val safeProjectId = id.filter { it.isLetterOrDigit() || it == '-' || it == '_' }
            require(safeProjectId.isNotEmpty()) { "Project id is invalid" }
            val pdfOutputDir = File(latexConf.pdfPath, "projects/$safeProjectId")
            if (!pdfOutputDir.exists() && !pdfOutputDir.mkdirs()) {
                throw IllegalStateException("Unable to create project PDF output directory")
            }

            val pdfFile = File(pdfOutputDir, "${mainFile.nameWithoutExtension}.pdf")
            if (pdfFile.exists() && !pdfFile.delete()) {
                throw IllegalStateException("Unable to remove previous project PDF")
            }

            val logFile = File(pdfOutputDir, "pdflatex.log")
            val process = ProcessBuilder(
                latexConf.engine,
                "-interaction=nonstopmode",
                "-halt-on-error",
                "-output-directory", pdfOutputDir.absolutePath,
                mainFile.name
            )
                .directory(projectDirectory)
                .redirectErrorStream(true)
                .redirectOutput(logFile)
                .start()

            val finished = process.waitFor(180, TimeUnit.SECONDS)
            if (!finished) {
                process.destroyForcibly()
                process.waitFor(5, TimeUnit.SECONDS)
                throw Exception("Latex project compile timed out")
            }

            val compilerOutput = logFile.takeIf { it.exists() }?.readText().orEmpty()
            logFile.delete()

            if (pdfFile.exists() && pdfFile.length() > 0L) {
                if (process.exitValue() != 0) {
                    logger.info(
                        "pdflatex returned non-zero but produced a project PDF. " +
                            "exit=${process.exitValue()}\n$compilerOutput"
                    )
                }
                return pdfFile
            }

            logger.error("Error during project latex compile:\n$compilerOutput")
            throw Exception("Latex project compile failed:\n$compilerOutput")
        } catch (e: Exception) {
            throw Exception("Error while compiling project $id ${e.message}: ${e.stackTraceToString()}")
        }
    }

    fun updateFile(projectId: String, title: String, content: String){
        try {
            val projectPath = transaction(connection){
                LatexProjectsTable.selectAll().where {
                    LatexProjectsTable.id eq projectId
                }.first()[LatexProjectsTable.folder]
            }

            File("$projectPath/$title").writeText(content)
        }catch (e: Exception) {
            throw Exception("Error while updating the file $title ${e.message}: ${e.stackTraceToString()}")
        }
    }

    fun getProjects(): List<LatexProjectInfoJson>{
        return transaction(connection) {
            LatexProjectsTable.selectAll().map {
                LatexProjectInfoJson(
                    it[LatexProjectsTable.title],
                    it[LatexProjectsTable.mainFile],
                    it[LatexProjectsTable.id].value
                )
            }
        }
    }

    fun getFilesContent(projectId: String): List<LatexNoteJson>{
        try {
            val projectPath = transaction(connection){
                LatexProjectsTable.selectAll().where {
                    LatexProjectsTable.id eq projectId
                }.first()[LatexProjectsTable.folder]
            }

            return File(projectPath).listFiles().map {
                LatexNoteJson(
                    it.name,
                    it.readText(),
                    ""
                )
            }
        }catch (e: Exception){
            throw Exception("Error while reading files for project $projectId ${e.message}: ${e.stackTraceToString()}")
        }
    }

    fun deleteProject(id: String){
        val projectPath = transaction(connection){
            LatexProjectsTable.selectAll().where {
                LatexProjectsTable.id eq id
            }.first()[LatexProjectsTable.folder]
        }

        transaction(connection){
            LatexProjectsTable.deleteWhere {
                LatexProjectsTable.id eq id
            }
        }

        File(projectPath).deleteRecursively()
    }

}