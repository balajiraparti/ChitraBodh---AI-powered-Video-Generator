param(
  [Parameter(Mandatory=$true)][string]$Image,
  [Parameter(Mandatory=$true)][string]$EnabledUntil,
  [string]$Project='chitrabodh',
  [string]$Region='us-central1'
)
$ErrorActionPreference='Stop'
$deadline=[DateTimeOffset]::Parse($EnabledUntil)
if($deadline -le [DateTimeOffset]::UtcNow -or $deadline -gt [DateTimeOffset]::UtcNow.AddDays(8)){throw 'Choose an activation window no longer than eight days.'}
function Invoke-Gcloud { & gcloud @args; if($LASTEXITCODE -ne 0){throw 'Google Cloud deployment command failed'} }
$worker="chitrabodh-worker@$Project.iam.gserviceaccount.com"
$dispatch="chitrabodh-dispatch@$Project.iam.gserviceaccount.com"
$scheduler="chitrabodh-scheduler@$Project.iam.gserviceaccount.com"
$specs=@(
 @{role='generation';cpu='2';memory='8Gi';timeout='1500s'},
 @{role='storyboard';cpu='1';memory='1Gi';timeout='360s'},
 @{role='publishing';cpu='1';memory='512Mi';timeout='120s'},
 @{role='cleanup';cpu='1';memory='512Mi';timeout='180s'}
)
foreach($spec in $specs){
 $job='chitrabodh-'+$spec.role
 Invoke-Gcloud run jobs deploy $job --project=$Project --region=$Region --image=$Image --service-account=$worker --tasks=1 --parallelism=1 --max-retries=0 --cpu=$($spec.cpu) --memory=$($spec.memory) --task-timeout=$($spec.timeout) "--args=node,deploy/cloud-run/entry.mjs,$($spec.role)" --set-env-vars=WORKER_SECRET_FILE=/secrets/runtime/config.json --set-secrets=/secrets/runtime/config.json=chitrabodh-worker-runtime:1 --quiet
 Invoke-Gcloud run jobs add-iam-policy-binding $job --project=$Project --region=$Region --member=serviceAccount:$dispatch --role=roles/run.invoker --quiet --format='value(etag)'
 Invoke-Gcloud run jobs add-iam-policy-binding $job --project=$Project --region=$Region --member=serviceAccount:$dispatch --role=roles/run.viewer --quiet --format='value(etag)'
}
Invoke-Gcloud run deploy chitrabodh-dispatch --project=$Project --region=$Region --image=$Image --service-account=$dispatch --no-allow-unauthenticated --min-instances=0 --max-instances=1 --concurrency=1 --cpu=1 --memory=512Mi --timeout=240s --cpu-throttling "--args=node,deploy/cloud-run/entry.mjs,dispatcher" "--set-env-vars=WORKER_SECRET_FILE=/secrets/runtime/config.json,GCP_PROJECT=$Project,GCP_REGION=$Region,WORKERS_ENABLED_UNTIL=$EnabledUntil" --set-secrets=/secrets/runtime/config.json=chitrabodh-dispatch-runtime:1 --quiet
Invoke-Gcloud run services add-iam-policy-binding chitrabodh-dispatch --project=$Project --region=$Region --member=serviceAccount:$scheduler --role=roles/run.invoker --quiet --format='value(etag)'
# Scheduler is created separately after live validation. Never expose /tick publicly.
