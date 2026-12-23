// Job statuses that count as "finished". A customer with a job outside this
// list is considered to have a job in progress and cannot be deleted.
module.exports = { FINISHED_STATUSES: ['completed', 'collected', 'cancelled'] };
