import assert from 'node:assert/strict';
// The committed policy is a ceiling: runtime switches cannot elevate it.
export function publicationAuthorization({policy,env}){
 assert.equal(policy.schema,'fellas-autonomous-publication-policy-v1');
 assert.equal(policy.repository,'Darstill7/fellas-hall-of-fame');
 assert.equal(policy.branch,'main');
 assert.equal(policy.requiredWriter,'repository-scoped-github-app');
 assert.deepEqual([...policy.allowedEvents].sort(),['schedule','workflow_dispatch']);
 for(const key of ['requireVerifiedBaseline','requireExactCandidate','requireDeploymentVerification'])assert.equal(policy[key],true,'Mandatory protection disabled: '+key);
 assert.equal(policy.commissionerNotification,'exceptions-only');
 assert.equal(typeof policy.publicationEnabled,'boolean');
 assert.equal(typeof policy.recoveryEnabled,'boolean');
 assert(!policy.recoveryEnabled||policy.publicationEnabled,'Recovery cannot be enabled independently of publication');
 assert.equal(env.GITHUB_ACTIONS,'true');
 assert.equal(env.GITHUB_REPOSITORY,policy.repository);
 const requested=env.FELLAS_AUTONOMOUS_PUBLICATION==='YES';
 const recoveryRequested=env.FELLAS_AUTONOMOUS_RECOVERY==='YES';
 if(requested){
  assert(policy.publicationEnabled,'Committed policy disables production publication');
  assert.equal(env.GITHUB_REF,'refs/heads/'+policy.branch);
  assert(policy.allowedEvents.includes(env.GITHUB_EVENT_NAME),'Untrusted publication event');
  assert.equal(env.FELLAS_TRUSTED_WRITER,'YES','Trusted writer is not configured');
 }
 if(recoveryRequested)assert(requested&&policy.recoveryEnabled,'Recovery not authorized by committed policy');
 return {publicationEnabled:requested,recoveryEnabled:recoveryRequested};
}
