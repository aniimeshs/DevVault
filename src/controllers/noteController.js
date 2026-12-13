const Note = require('../models/Note');
const Project = require('../models/Project');

// Fields a client may set on a note; anything else (like `user`) is ignored
const NOTE_FIELDS = ['title', 'content', 'tags', 'project'];
const pickFields = (body, fields) =>
  Object.fromEntries(fields.filter((f) => body[f] !== undefined).map((f) => [f, body[f]]));

// A note may only point at a project the same user owns
const ownsProject = (projectId, userId) =>
  Project.exists({ _id: projectId, user: userId });

const escapeRegex = (text) => text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

// Create a new note
exports.createNote = async (req, res, next) => {
  try {
    const data = pickFields(req.body, NOTE_FIELDS);
    if (!data.project || !(await ownsProject(data.project, req.user.id))) {
      return res.status(400).json({ error: 'Project not found or unauthorized' });
    }
    const note = await Note.create({ ...data, user: req.user.id });
    res.status(201).json(note);
  } catch (err) {
    next(err);
  }
};

// Get all notes for logged-in user with filters, tags, search, and sort
exports.getAllNotes = async (req, res, next) => {
  try {
    const { project, tags, sort, search } = req.query;
    const query = { user: req.user.id };

    if (project) query.project = project;

    if (tags) {
      const tagsArray = tags.split(',');
      query.tags = { $in: tagsArray };
    }

    if (search) {
      const searchRegex = new RegExp(escapeRegex(String(search)), 'i'); // Case-insensitive, literal match
      query.$or = [
        { title: searchRegex },
        { content: searchRegex }
      ];
    }

    let notesQuery = Note.find(query).populate('project', 'title'); // ✅ Populate project title

    if (sort) {
      const sortOptions = sort.split(',').join(' ');
      notesQuery = notesQuery.sort(sortOptions);
    }

    const notes = await notesQuery;
    res.json(notes);
  } catch (err) {
    next(err);
  }
};

// Get a single note
exports.getNoteById = async (req, res, next) => {
  try {
    const note = await Note.findOne({ _id: req.params.id, user: req.user.id }).populate('project', 'title');
    if (!note) return res.status(404).json({ error: 'Note not found' });
    res.json(note);
  } catch (err) {
    next(err);
  }
};

// Update a note
exports.updateNote = async (req, res, next) => {
  try {
    const data = pickFields(req.body, NOTE_FIELDS);
    if (data.project && !(await ownsProject(data.project, req.user.id))) {
      return res.status(400).json({ error: 'Project not found or unauthorized' });
    }
    const note = await Note.findOneAndUpdate(
      { _id: req.params.id, user: req.user.id },
      data,
      { new: true, runValidators: true }
    );
    if (!note) return res.status(404).json({ error: 'Note not found or unauthorized' });
    res.json(note);
  } catch (err) {
    next(err);
  }
};

// Delete a note
exports.deleteNote = async (req, res, next) => {
  try {
    const note = await Note.findOneAndDelete({ _id: req.params.id, user: req.user.id });
    if (!note) return res.status(404).json({ error: 'Note not found or unauthorized' });
    res.json({ message: 'Note deleted successfully' });
  } catch (err) {
    next(err);
  }
};
