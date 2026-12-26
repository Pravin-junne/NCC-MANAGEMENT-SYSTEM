const session = require("express-session");
const SessionModel = require("../models/session");

class MongooseSessionStore extends session.Store {
  constructor(options = {}) {
    super();
    this.ttlMs = (options.ttlSeconds || 60 * 60 * 24 * 7) * 1000;
  }

  async get(sid, callback) {
    try {
      const doc = await SessionModel.findById(sid).lean();
      if (!doc || doc.expires <= new Date()) {
        return callback(null, null);
      }
      return callback(null, JSON.parse(doc.session));
    } catch (err) {
      return callback(err);
    }
  }

  async set(sid, sess, callback) {
    try {
      const expires = sess?.cookie?.expires
        ? new Date(sess.cookie.expires)
        : new Date(Date.now() + this.ttlMs);
      await SessionModel.findByIdAndUpdate(
        sid,
        { _id: sid, expires, session: JSON.stringify(sess) },
        { upsert: true, new: true }
      );
      return callback(null);
    } catch (err) {
      return callback(err);
    }
  }

  async destroy(sid, callback) {
    try {
      await SessionModel.findByIdAndDelete(sid);
      return callback(null);
    } catch (err) {
      return callback(err);
    }
  }

  async touch(sid, sess, callback) {
    try {
      const expires = sess?.cookie?.expires
        ? new Date(sess.cookie.expires)
        : new Date(Date.now() + this.ttlMs);
      await SessionModel.findByIdAndUpdate(sid, { expires });
      return callback(null);
    } catch (err) {
      return callback(err);
    }
  }
}

module.exports = MongooseSessionStore;
