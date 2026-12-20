

db = db.getSiblingDB('whiteboard_db');

db.createCollection('users', {
  validator: {
    $jsonSchema: {
      bsonType: 'object',
      required: ['id', 'username', 'email', 'password'],
      properties: {
        id: { bsonType: 'string' },
        username: { bsonType: 'string' },
        email: { bsonType: 'string' },
        password: { bsonType: 'string' },
        activeSessionId: { bsonType: ['string', 'null'] },
        createdAt: { bsonType: 'string' }
      }
    }
  }
});

db.users.createIndex({ id: 1 }, { unique: true });
db.users.createIndex({ email: 1 }, { unique: true });

db.createCollection('boards', {
  validator: {
    $jsonSchema: {
      bsonType: 'object',
      required: ['boardId'],
      properties: {
        boardId: { bsonType: 'string' },
        title: { bsonType: 'string' },
        ownerId: { bsonType: ['string', 'null'] },
        ownerName: { bsonType: 'string' },
        collaboratorsDetails: { bsonType: 'array' },
        background: { bsonType: 'object' },
        elements: { bsonType: 'array' },
        comments: { bsonType: 'array' },
        chatMessages: { bsonType: 'array' },
        createdAt: { bsonType: 'string' },
        updatedAt: { bsonType: 'string' }
      }
    }
  }
});

db.boards.createIndex({ boardId: 1 }, { unique: true });
db.boards.createIndex({ ownerId: 1 });
