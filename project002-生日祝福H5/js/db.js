var DB = (function() {
  var DB_NAME = 'birthday-h5-db';
  var DB_VERSION = 2;
  var db = null;

  function open() {
    return new Promise(function(resolve, reject) {
      var request = indexedDB.open(DB_NAME, DB_VERSION);
      request.onupgradeneeded = function(e) {
        var database = e.target.result;
        if (!database.objectStoreNames.contains('people')) {
          var store = database.createObjectStore('people', { keyPath: 'id' });
          store.createIndex('birthday', 'birthday', { unique: false });
          store.createIndex('name', 'name', { unique: false });
        }
        if (!database.objectStoreNames.contains('config')) {
          database.createObjectStore('config', { keyPath: 'key' });
        }
        if (!database.objectStoreNames.contains('history')) {
          var histStore = database.createObjectStore('history', { keyPath: 'id' });
          histStore.createIndex('createdAt', 'createdAt', { unique: false });
        }
        if (!database.objectStoreNames.contains('customTemplates')) {
          var tplStore = database.createObjectStore('customTemplates', { keyPath: 'id' });
          tplStore.createIndex('name', 'name', { unique: false });
        }
      };
      request.onsuccess = function(e) {
        db = e.target.result;
        resolve(db);
      };
      request.onerror = function(e) {
        reject(e.target.error);
      };
    });
  }

  function store(name, mode) {
    var tx = db.transaction(name, mode);
    return tx.objectStore(name);
  }

  function promiseRequest(request) {
    return new Promise(function(resolve, reject) {
      request.onsuccess = function() { resolve(request.result); };
      request.onerror = function() { reject(request.error); };
    });
  }

  var api = {
    init: open,

    addPerson: function(person) {
      person.id = person.id || uuid();
      person.createdAt = Date.now();
      return promiseRequest(store('people', 'readwrite').add(person)).then(function() { return person; });
    },

    updatePerson: function(person) {
      return promiseRequest(store('people', 'readwrite').put(person)).then(function() { return person; });
    },

    deletePerson: function(id) {
      return promiseRequest(store('people', 'readwrite').delete(id));
    },

    getAllPeople: function() {
      return promiseRequest(store('people', 'readonly').getAll());
    },

    getPerson: function(id) {
      return promiseRequest(store('people', 'readonly').get(id));
    },

    getBirthdayPeople: function(month) {
      return DB.getAllPeople().then(function(all) {
        var prefix = (month < 10 ? '0' : '') + month + '-';
        return all.filter(function(p) { return p.birthday.startsWith(prefix); });
      });
    },

    importPeople: function(people) {
      var s = store('people', 'readwrite');
      return Promise.all(people.map(function(p) {
        p.id = p.id || uuid();
        p.createdAt = Date.now();
        return promiseRequest(s.put(p));
      }));
    },

    getConfig: function(key) {
      return promiseRequest(store('config', 'readonly').get(key)).then(function(v) {
        return v ? v.value : null;
      }).catch(function() { return null; });
    },

    setConfig: function(key, value) {
      return promiseRequest(store('config', 'readwrite').put({ key: key, value: value }));
    },

    addHistory: function(entry) {
      entry.id = entry.id || uuid();
      entry.createdAt = Date.now();
      return promiseRequest(store('history', 'readwrite').add(entry)).then(function() { return entry; });
    },

    getHistory: function() {
      return promiseRequest(store('history', 'readonly').getAll()).then(function(all) {
        return all.sort(function(a, b) { return b.createdAt - a.createdAt; });
      });
    },

    deleteHistory: function(id) {
      return promiseRequest(store('history', 'readwrite').delete(id));
    },

    addCustomTemplate: function(tpl) {
      tpl.id = tpl.id || uuid();
      tpl.createdAt = Date.now();
      return promiseRequest(store('customTemplates', 'readwrite').put(tpl)).then(function() { return tpl; });
    },

    getCustomTemplate: function(id) {
      return promiseRequest(store('customTemplates', 'readonly').get(id));
    },

    getAllCustomTemplates: function() {
      return promiseRequest(store('customTemplates', 'readonly').getAll());
    },

    deleteCustomTemplate: function(id) {
      return promiseRequest(store('customTemplates', 'readwrite').delete(id));
    }
  };

  return api;
})();
