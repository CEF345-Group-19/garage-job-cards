(function () {
  var root = (window.WrenchCard = window.WrenchCard || {});
  var utils = root.utils;

  /**
   * SINGLE SWITCH: Set USE_MOCK to false when the real back-end API implements
   * all endpoints documented in docs/api.md.
   */
  var USE_MOCK = true;
  var API_BASE = '/api';

  var TOKEN_KEY = 'wrenchcard_token';
  var USER_KEY = 'wrenchcard_user';
  var MOCK_DB_KEY = 'wrenchcard_mock_db_v1';

  var DEMO_ACCOUNTS = [
    {
      id: 1,
      name: 'Pa Tanyi Fon',
      phone: '670000001',
      password: 'owner123',
      role: 'owner',
    },
    {
      id: 2,
      name: 'Emmanuel Ngwa',
      phone: '677112233',
      password: 'mech123',
      role: 'mechanic',
    },
    {
      id: 3,
      name: 'Brice Tabi',
      phone: '678445566',
      password: 'mech123',
      role: 'mechanic',
    },
  ];

  function createApiError(status, code, message) {
    var err = new Error(message || 'Something went wrong');
    err.status = status;
    err.code = code || 'ERROR';
    return err;
  }

  function daysAgoISO(daysAgo, hour, minute) {
    var d = new Date();
    d.setDate(d.getDate() - daysAgo);
    d.setHours(hour || 9, minute || 0, 0, 0);
    return utils.todayISO(d);
  }

  function buildSeedDb() {
    var today = daysAgoISO(0);
    var yesterday = daysAgoISO(1);
    var twoDaysAgo = daysAgoISO(2);
    var threeDaysAgo = daysAgoISO(3);

    return {
      nextJobId: 1007,
      nextPartId: 11,
      nextLineId: 10,
      users: DEMO_ACCOUNTS.map(function (u) {
        return { id: u.id, name: u.name, phone: u.phone, role: u.role };
      }),
      parts: [
        { id: 1, name: 'Brake Pads (Front)', unit: 'set', unitPrice: 18500, quantity: 3, minQuantity: 4 },
        { id: 2, name: 'Oil Filter', unit: 'piece', unitPrice: 4500, quantity: 14, minQuantity: 5 },
        { id: 3, name: 'Engine Oil 5W-30', unit: 'litre', unitPrice: 6500, quantity: 6, minQuantity: 8 },
        { id: 4, name: 'Air Filter', unit: 'piece', unitPrice: 5500, quantity: 9, minQuantity: 4 },
        { id: 5, name: 'Spark Plugs', unit: 'set', unitPrice: 8000, quantity: 2, minQuantity: 3 },
        { id: 6, name: 'Timing Belt', unit: 'piece', unitPrice: 22000, quantity: 4, minQuantity: 2 },
        { id: 7, name: 'Coolant', unit: 'litre', unitPrice: 3500, quantity: 11, minQuantity: 5 },
        { id: 8, name: 'Alternator Belt', unit: 'piece', unitPrice: 9500, quantity: 5, minQuantity: 3 },
        { id: 9, name: 'Fuel Filter', unit: 'piece', unitPrice: 6000, quantity: 1, minQuantity: 4 },
        { id: 10, name: 'Battery 12V 60Ah', unit: 'piece', unitPrice: 55000, quantity: 2, minQuantity: 2 },
      ],
      jobs: [
        {
          id: 1006,
          ref: 'JC-1006',
          customerName: 'Mami Grace Ashu',
          customerPhone: '677 234 510',
          vehicleReg: 'SW 219 BC',
          vehicleModel: 'Honda CR-V 2016',
          problem: 'Squeaking front brakes and slight pulling when stopping.',
          mechanicId: 2,
          mechanicName: 'Emmanuel Ngwa',
          status: 'in_repair',
          createdAt: today,
          updatedAt: today,
          labourCharge: 10000,
          parts: [
            {
              id: 1,
              partId: 1,
              name: 'Brake Pads (Front)',
              unit: 'set',
              quantity: 1,
              unitPrice: 18500,
              billed: false,
            },
          ],
        },
        {
          id: 1005,
          ref: 'JC-1005',
          customerName: 'Mr. Divine Ndi',
          customerPhone: '651 890 342',
          vehicleReg: 'LT 482 AA',
          vehicleModel: 'Toyota Corolla 2013',
          problem: 'Overheating in traffic around Mile 17.',
          mechanicId: 3,
          mechanicName: 'Brice Tabi',
          status: 'diagnosed',
          createdAt: today,
          updatedAt: today,
          labourCharge: 8000,
          parts: [
            {
              id: 2,
              partId: 7,
              name: 'Coolant',
              unit: 'litre',
              quantity: 2,
              unitPrice: 3500,
              billed: true,
            },
          ],
        },
        {
          id: 1004,
          ref: 'JC-1004',
          customerName: 'Mrs. Clarisse Eyong',
          customerPhone: '694 112 708',
          vehicleReg: 'LT 905 DE',
          vehicleModel: 'Hyundai Tucson 2018',
          problem: 'Full 10,000 km service: oil change and filters.',
          mechanicId: 2,
          mechanicName: 'Emmanuel Ngwa',
          status: 'completed',
          createdAt: today,
          updatedAt: today,
          labourCharge: 7500,
          parts: [
            { id: 3, partId: 3, name: 'Engine Oil 5W-30', unit: 'litre', quantity: 4, unitPrice: 6500, billed: true },
            { id: 4, partId: 2, name: 'Oil Filter', unit: 'piece', quantity: 1, unitPrice: 4500, billed: true },
            { id: 5, partId: 4, name: 'Air Filter', unit: 'piece', quantity: 1, unitPrice: 5500, billed: true },
          ],
        },
        {
          id: 1003,
          ref: 'JC-1003',
          customerName: 'Mr. Bertrand Enow',
          customerPhone: '670 456 219',
          vehicleReg: 'SW 104 AB',
          vehicleModel: 'Toyota RAV4 2015',
          problem: 'Engine misfires when starting in the morning.',
          mechanicId: 3,
          mechanicName: 'Brice Tabi',
          status: 'received',
          createdAt: today,
          updatedAt: today,
          labourCharge: 0,
          parts: [],
        },
        {
          id: 1002,
          ref: 'JC-1002',
          customerName: 'Dr. Pauline Mbah',
          customerPhone: '655 301 884',
          vehicleReg: 'SW 663 EF',
          vehicleModel: 'Honda Civic 2012',
          problem: 'Car will not start; battery drains overnight.',
          mechanicId: 2,
          mechanicName: 'Emmanuel Ngwa',
          status: 'collected',
          createdAt: yesterday,
          updatedAt: yesterday,
          labourCharge: 5000,
          parts: [
            { id: 6, partId: 10, name: 'Battery 12V 60Ah', unit: 'piece', quantity: 1, unitPrice: 55000, billed: true },
          ],
        },
        {
          id: 1001,
          ref: 'JC-1001',
          customerName: 'Mr. Samuel Fru',
          customerPhone: '680 719 420',
          vehicleReg: 'NW 318 CA',
          vehicleModel: 'Hyundai Accent 2017',
          problem: 'Whistling belt noise under bonnet and weak AC.',
          mechanicId: 3,
          mechanicName: 'Brice Tabi',
          status: 'collected',
          createdAt: twoDaysAgo,
          updatedAt: twoDaysAgo,
          labourCharge: 12000,
          parts: [
            { id: 7, partId: 8, name: 'Alternator Belt', unit: 'piece', quantity: 1, unitPrice: 9500, billed: true },
            { id: 8, partId: 5, name: 'Spark Plugs', unit: 'set', quantity: 1, unitPrice: 8000, billed: true },
          ],
        },
        {
          id: 1000,
          ref: 'JC-1000',
          customerName: 'Mr. Elvis Tambe',
          customerPhone: '674 881 205',
          vehicleReg: 'SW 771 AD',
          vehicleModel: 'Toyota Hilux 2016',
          problem: 'Fuel filter replacement and engine tune-up.',
          mechanicId: 2,
          mechanicName: 'Emmanuel Ngwa',
          status: 'collected',
          createdAt: threeDaysAgo,
          updatedAt: threeDaysAgo,
          labourCharge: 9000,
          parts: [
            { id: 9, partId: 9, name: 'Fuel Filter', unit: 'piece', quantity: 1, unitPrice: 6000, billed: true },
          ],
        },
      ],
    };
  }

  function loadMockDb() {
    try {
      var raw = localStorage.getItem(MOCK_DB_KEY);
      if (raw) return JSON.parse(raw);
    } catch {
      // Ignore storage parse issues and re-seed below.
    }
    var seeded = buildSeedDb();
    saveMockDb(seeded);
    return seeded;
  }

  function saveMockDb(db) {
    try {
      localStorage.setItem(MOCK_DB_KEY, JSON.stringify(db));
    } catch {
      // Ignore quota errors in restricted browsers.
    }
  }

  function clone(value) {
    return JSON.parse(JSON.stringify(value));
  }

  function enrichJob(job) {
    var copy = clone(job);
    copy.partsTotal = utils.calculatePartsTotal(copy.parts);
    copy.total = utils.calculateJobTotal(copy);
    copy.unbilledPartsCount = utils.getUnbilledParts(copy.parts).length;
    return copy;
  }

  function delay(ms) {
    return new Promise(function (resolve) {
      setTimeout(resolve, ms);
    });
  }

  function getToken() {
    return localStorage.getItem(TOKEN_KEY) || '';
  }

  function getUser() {
    try {
      var raw = localStorage.getItem(USER_KEY);
      return raw ? JSON.parse(raw) : null;
    } catch {
      return null;
    }
  }

  function setSession(token, user) {
    localStorage.setItem(TOKEN_KEY, token);
    localStorage.setItem(USER_KEY, JSON.stringify(user));
  }

  function clearSession() {
    localStorage.removeItem(TOKEN_KEY);
    localStorage.removeItem(USER_KEY);
  }

  function requireMockAuth() {
    var user = getUser();
    var token = getToken();
    if (!user || !token) {
      throw createApiError(401, 'UNAUTHORIZED', 'Authentication required');
    }
    return user;
  }

  function requireMockOwner() {
    var user = requireMockAuth();
    if (user.role !== 'owner') {
      throw createApiError(403, 'FORBIDDEN', 'Requires owner role');
    }
    return user;
  }

  function computeDailyReport(db, targetDate) {
    var date = targetDate || utils.todayISO();
    var matching = db.jobs.filter(function (j) {
      var isDone = j.status === 'completed' || j.status === 'collected';
      return isDone && (j.updatedAt === date || j.createdAt === date);
    });

    var partsTotal = 0;
    var labourTotal = 0;
    matching.forEach(function (j) {
      partsTotal += utils.calculatePartsTotal(j.parts);
      labourTotal += Math.max(0, Math.round(Number(j.labourCharge) || 0));
    });

    var byDayMap = {};
    db.jobs.forEach(function (j) {
      if (j.status !== 'completed' && j.status !== 'collected') return;
      var dayKey = j.updatedAt || j.createdAt;
      if (!byDayMap[dayKey]) {
        byDayMap[dayKey] = { date: dayKey, jobCount: 0, partsTotal: 0, labourTotal: 0, total: 0 };
      }
      var p = utils.calculatePartsTotal(j.parts);
      var l = Math.max(0, Math.round(Number(j.labourCharge) || 0));
      byDayMap[dayKey].jobCount += 1;
      byDayMap[dayKey].partsTotal += p;
      byDayMap[dayKey].labourTotal += l;
      byDayMap[dayKey].total += p + l;
    });

    var history = Object.keys(byDayMap)
      .sort()
      .reverse()
      .map(function (k) {
        return byDayMap[k];
      });

    var lowStockParts = db.parts
      .filter(utils.isLowStock)
      .sort(function (a, b) {
        return a.quantity - b.quantity;
      });

    return {
      date: date,
      jobCount: matching.length,
      partsTotal: partsTotal,
      labourTotal: labourTotal,
      total: partsTotal + labourTotal,
      history: history,
      lowStockParts: clone(lowStockParts),
    };
  }

  /**
   * Simulates the exact API contract documented in docs/api.md.
   */
  async function mockRequest(method, path, body) {
    await delay(140);

    var urlParts = path.split('?');
    var cleanPath = urlParts[0];
    var params = new URLSearchParams(urlParts[1] || '');
    var db = loadMockDb();

    // POST /api/auth/login
    if (method === 'POST' && cleanPath === '/auth/login') {
      var phone = utils.normalizePhone(body && body.phone);
      var password = String((body && body.password) || '');
      if (!phone || !password) {
        throw createApiError(400, 'VALIDATION_ERROR', 'Phone and password are required');
      }
      var account = DEMO_ACCOUNTS.find(function (u) {
        return u.phone === phone && u.password === password;
      });
      if (!account) {
        throw createApiError(401, 'INVALID_CREDENTIALS', 'Invalid phone or password');
      }
      var user = {
        id: account.id,
        name: account.name,
        phone: account.phone,
        role: account.role,
      };
      var token = 'mock-' + account.role + '-' + Date.now();
      return { token: token, user: user };
    }

    // POST /api/auth/logout
    if (method === 'POST' && cleanPath === '/auth/logout') {
      return { ok: true };
    }

    // Everything below requires authentication
    requireMockAuth();

    // GET /api/users?role=mechanic
    if (method === 'GET' && cleanPath === '/users') {
      var roleFilter = params.get('role');
      var users = db.users.filter(function (u) {
        return !roleFilter || u.role === roleFilter;
      });
      return clone(users);
    }

    // GET /api/jobs
    if (method === 'GET' && cleanPath === '/jobs') {
      var statusFilter = params.get('status');
      var search = utils.normalizeRegistration(params.get('search'));
      var mechanicFilter = params.get('mechanicId');
      var list = db.jobs.filter(function (j) {
        if (statusFilter && statusFilter !== 'all' && j.status !== statusFilter) return false;
        if (mechanicFilter && String(j.mechanicId) !== String(mechanicFilter)) return false;
        if (search && utils.normalizeRegistration(j.vehicleReg).indexOf(search) === -1) return false;
        return true;
      });
      list.sort(function (a, b) {
        return b.id - a.id;
      });
      return list.map(enrichJob);
    }

    // POST /api/jobs
    if (method === 'POST' && cleanPath === '/jobs') {
      var validation = utils.validateJobCard(body);
      if (!validation.valid) {
        var firstKey = Object.keys(validation.errors)[0];
        throw createApiError(400, 'VALIDATION_ERROR', validation.errors[firstKey]);
      }
      var mech = db.users.find(function (u) {
        return String(u.id) === String(body.mechanicId);
      });
      if (!mech) {
        throw createApiError(404, 'NOT_FOUND', 'Selected mechanic was not found');
      }
      var id = db.nextJobId++;
      var today = utils.todayISO();
      var job = {
        id: id,
        ref: 'JC-' + id,
        customerName: String(body.customerName).trim(),
        customerPhone: String(body.customerPhone).trim(),
        vehicleReg: utils.normalizeRegistration(body.vehicleReg),
        vehicleModel: String(body.vehicleModel || '').trim(),
        problem: String(body.problem).trim(),
        mechanicId: mech.id,
        mechanicName: mech.name,
        status: 'received',
        createdAt: today,
        updatedAt: today,
        labourCharge: Math.max(0, Math.round(Number(body.labourCharge) || 0)),
        parts: [],
      };
      db.jobs.unshift(job);
      saveMockDb(db);
      return enrichJob(job);
    }

    // Match /api/jobs/:id/...
    var jobMatch = cleanPath.match(/^\/jobs\/(\d+)(?:\/(.*))?$/);
    if (jobMatch) {
      var jobId = Number(jobMatch[1]);
      var subPath = jobMatch[2] || '';
      var targetJob = db.jobs.find(function (j) {
        return j.id === jobId;
      });
      if (!targetJob) {
        throw createApiError(404, 'NOT_FOUND', 'No job card with id ' + jobId);
      }

      // GET /api/jobs/:id
      if (method === 'GET' && !subPath) {
        return enrichJob(targetJob);
      }

      // PATCH /api/jobs/:id/status
      if (method === 'PATCH' && subPath === 'status') {
        var desired = body && body.status;
        if (!utils.isValidTransition(targetJob.status, desired)) {
          throw createApiError(
            400,
            'INVALID_STATUS_TRANSITION',
            'Cannot move directly from ' + targetJob.status + ' to ' + desired
          );
        }
        if (desired === 'completed' || desired === 'collected') {
          var closeCheck = utils.canCloseJob(targetJob);
          if (!closeCheck.ok) {
            throw createApiError(409, 'UNBILLED_PARTS', closeCheck.reason);
          }
        }
        targetJob.status = desired;
        targetJob.updatedAt = utils.todayISO();
        saveMockDb(db);
        return enrichJob(targetJob);
      }

      // PATCH /api/jobs/:id/labour
      if (method === 'PATCH' && subPath === 'labour') {
        var labourCheck = utils.validateLabour(body && body.labourCharge);
        if (!labourCheck.valid) {
          throw createApiError(400, 'VALIDATION_ERROR', labourCheck.message);
        }
        targetJob.labourCharge = Number(body.labourCharge);
        targetJob.updatedAt = utils.todayISO();
        saveMockDb(db);
        return enrichJob(targetJob);
      }

      // POST /api/jobs/:id/parts
      if (method === 'POST' && subPath === 'parts') {
        var partId = Number(body && body.partId);
        var part = db.parts.find(function (p) {
          return p.id === partId;
        });
        if (!part) {
          throw createApiError(404, 'NOT_FOUND', 'No part with id ' + partId);
        }
        var qty = Number(body && body.quantity);
        if (!utils.isPositiveInt(qty)) {
          throw createApiError(400, 'VALIDATION_ERROR', 'Quantity must be a whole number above 0');
        }
        if (qty > part.quantity) {
          throw createApiError(409, 'INSUFFICIENT_STOCK', 'Only ' + part.quantity + ' in stock');
        }
        part.quantity -= qty;
        targetJob.parts.push({
          id: db.nextLineId++,
          partId: part.id,
          name: part.name,
          unit: part.unit,
          quantity: qty,
          unitPrice: part.unitPrice,
          billed: Boolean(body && body.billed),
        });
        targetJob.updatedAt = utils.todayISO();
        saveMockDb(db);
        return enrichJob(targetJob);
      }

      // Match /api/jobs/:id/parts/:lineId
      var lineMatch = subPath.match(/^parts\/(\d+)$/);
      if (lineMatch) {
        var lineId = Number(lineMatch[1]);
        var lineIndex = targetJob.parts.findIndex(function (l) {
          return l.id === lineId;
        });
        if (lineIndex === -1) {
          throw createApiError(404, 'NOT_FOUND', 'Part line not found on this job card');
        }
        var line = targetJob.parts[lineIndex];

        if (method === 'PATCH') {
          if (typeof (body && body.billed) !== 'boolean') {
            throw createApiError(400, 'VALIDATION_ERROR', 'Provide billed as true or false');
          }
          line.billed = body.billed;
          targetJob.updatedAt = utils.todayISO();
          saveMockDb(db);
          return enrichJob(targetJob);
        }

        if (method === 'DELETE') {
          var stockPart = db.parts.find(function (p) {
            return p.id === line.partId;
          });
          if (stockPart) {
            stockPart.quantity += line.quantity;
          }
          targetJob.parts.splice(lineIndex, 1);
          targetJob.updatedAt = utils.todayISO();
          saveMockDb(db);
          return enrichJob(targetJob);
        }
      }
    }

    // GET /api/parts (?low=true)
    if (method === 'GET' && cleanPath === '/parts') {
      var lowOnly = params.get('low') === 'true';
      var parts = db.parts.slice().sort(function (a, b) {
        return a.name.localeCompare(b.name);
      });
      return clone(lowOnly ? parts.filter(utils.isLowStock) : parts);
    }

    // POST /api/parts (owner only)
    if (method === 'POST' && cleanPath === '/parts') {
      requireMockOwner();
      var pv = utils.validatePartForm(body);
      if (!pv.valid) {
        var firstPartErr = Object.keys(pv.errors)[0];
        throw createApiError(400, 'VALIDATION_ERROR', pv.errors[firstPartErr]);
      }
      var newPart = {
        id: db.nextPartId++,
        name: String(body.name).trim(),
        unit: String(body.unit).trim(),
        unitPrice: Number(body.unitPrice),
        quantity: Number(body.quantity),
        minQuantity: Number(body.minQuantity),
      };
      db.parts.push(newPart);
      saveMockDb(db);
      return clone(newPart);
    }

    // Match /api/parts/:id and /api/parts/:id/restock
    var partMatch = cleanPath.match(/^\/parts\/(\d+)(?:\/(.*))?$/);
    if (partMatch) {
      requireMockOwner();
      var pId = Number(partMatch[1]);
      var pSub = partMatch[2] || '';
      var existingPart = db.parts.find(function (p) {
        return p.id === pId;
      });
      if (!existingPart) {
        throw createApiError(404, 'NOT_FOUND', 'No part with id ' + pId);
      }

      if (method === 'POST' && pSub === 'restock') {
        var rv = utils.validateRestock(body && body.quantity);
        if (!rv.valid) {
          throw createApiError(400, 'VALIDATION_ERROR', rv.message);
        }
        existingPart.quantity += Number(body.quantity);
        saveMockDb(db);
        return clone(existingPart);
      }

      if (method === 'PATCH' && !pSub) {
        var hasPrice = body && Object.prototype.hasOwnProperty.call(body, 'unitPrice');
        var hasMin = body && Object.prototype.hasOwnProperty.call(body, 'minQuantity');
        if (!hasPrice && !hasMin) {
          throw createApiError(400, 'VALIDATION_ERROR', 'Provide unitPrice and/or minQuantity to update');
        }
        if (hasPrice && !utils.isNonNegativeInt(body.unitPrice)) {
          throw createApiError(400, 'VALIDATION_ERROR', 'Unit price must be a whole number, 0 or more');
        }
        if (hasMin && !utils.isNonNegativeInt(body.minQuantity)) {
          throw createApiError(400, 'VALIDATION_ERROR', 'Alert level must be a whole number, 0 or more');
        }
        if (hasPrice) existingPart.unitPrice = Number(body.unitPrice);
        if (hasMin) existingPart.minQuantity = Number(body.minQuantity);
        saveMockDb(db);
        return clone(existingPart);
      }
    }

    // GET /api/reports/daily?date=YYYY-MM-DD (owner only)
    if (method === 'GET' && cleanPath === '/reports/daily') {
      requireMockOwner();
      return computeDailyReport(db, params.get('date'));
    }

    throw createApiError(404, 'NOT_FOUND', 'Mock endpoint not found: ' + method + ' ' + cleanPath);
  }

  /**
   * Single HTTP helper used by every screen.
   * Handles Bearer token, unified JSON errors, and offline detection.
   */
  async function request(method, path, body) {
    if (USE_MOCK) {
      return mockRequest(method, path, body);
    }

    var headers = { Accept: 'application/json' };
    var token = getToken();
    if (token) {
      headers.Authorization = 'Bearer ' + token;
    }
    var options = { method: method, headers: headers };
    if (body !== undefined) {
      headers['Content-Type'] = 'application/json';
      options.body = JSON.stringify(body);
    }

    var response;
    try {
      response = await fetch(API_BASE + path, options);
    } catch {
      throw createApiError(0, 'NETWORK_ERROR', root.strings.errors.noConnection);
    }

    var data = null;
    try {
      data = await response.json();
    } catch {
      data = null;
    }

    if (!response.ok) {
      var errCode = (data && data.error) || 'HTTP_' + response.status;
      var errMsg = (data && data.message) || root.strings.errors.generic;
      if (response.status === 401 && path !== '/auth/login') {
        clearSession();
        if (typeof root.onUnauthorized === 'function') {
          root.onUnauthorized();
        }
      }
      throw createApiError(response.status, errCode, errMsg);
    }

    return data;
  }

  root.api = {
    USE_MOCK: USE_MOCK,
    DEMO_ACCOUNTS: DEMO_ACCOUNTS,
    getToken: getToken,
    getUser: getUser,
    setSession: setSession,
    clearSession: clearSession,
    resetMockData: function () {
      saveMockDb(buildSeedDb());
    },
    login: function (phone, password) {
      return request('POST', '/auth/login', { phone: phone, password: password });
    },
    logout: function () {
      return request('POST', '/auth/logout');
    },
    listMechanics: function () {
      return request('GET', '/users?role=mechanic');
    },
    listJobs: function (filters) {
      var f = filters || {};
      var qs = new URLSearchParams();
      if (f.status && f.status !== 'all') qs.set('status', f.status);
      if (f.search) qs.set('search', f.search);
      if (f.mechanicId) qs.set('mechanicId', String(f.mechanicId));
      var query = qs.toString();
      return request('GET', '/jobs' + (query ? '?' + query : ''));
    },
    getJob: function (id) {
      return request('GET', '/jobs/' + id);
    },
    createJob: function (payload) {
      return request('POST', '/jobs', payload);
    },
    advanceJobStatus: function (id, status) {
      return request('PATCH', '/jobs/' + id + '/status', { status: status });
    },
    updateJobLabour: function (id, labourCharge) {
      return request('PATCH', '/jobs/' + id + '/labour', { labourCharge: labourCharge });
    },
    addJobPart: function (jobId, payload) {
      return request('POST', '/jobs/' + jobId + '/parts', payload);
    },
    setJobPartBilled: function (jobId, lineId, billed) {
      return request('PATCH', '/jobs/' + jobId + '/parts/' + lineId, { billed: billed });
    },
    removeJobPart: function (jobId, lineId) {
      return request('DELETE', '/jobs/' + jobId + '/parts/' + lineId);
    },
    listParts: function (lowOnly) {
      return request('GET', '/parts' + (lowOnly ? '?low=true' : ''));
    },
    createPart: function (payload) {
      return request('POST', '/parts', payload);
    },
    restockPart: function (id, quantity) {
      return request('POST', '/parts/' + id + '/restock', { quantity: quantity });
    },
    updatePart: function (id, changes) {
      return request('PATCH', '/parts/' + id, changes);
    },
    getDailyReport: function (date) {
      var query = date ? '?date=' + encodeURIComponent(date) : '';
      return request('GET', '/reports/daily' + query);
    },
  };
})();
