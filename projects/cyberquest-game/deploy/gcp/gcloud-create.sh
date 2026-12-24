#!/usr/bin/env bash
# CyberQuest · create the server in Google Cloud. RUN ONLY AFTER THE OWNER'S YES (it starts paid resources, ~$35/month).
# Where: Google Cloud Shell (browser terminal, already signed in), from a folder that has vm-startup.sh.
# What it creates in project gen-lang-client-0054038153 ("Barlyq project", the one with the $300 credit):
#   static IP "cq-ip", firewall rules for 80/443, VM "cyberquest" (e2-medium, Debian 12, 30 GB balanced disk).
set -euo pipefail
PROJECT=${PROJECT:-gen-lang-client-0054038153}
REGION=${REGION:-europe-west3}      # Frankfurt: lowest latency from Kazakhstan among the cheap regions
ZONE=${ZONE:-europe-west3-a}
DOMAIN=${DOMAIN:-}                  # e.g. DOMAIN=cyberquest.kz once the domain exists (can be added later)
SSH_PUB=${SSH_PUB:-}                # the PUBLIC half of the deploy key (one line "ssh-ed25519 AAAA… cyberquest-deploy"), for upload.sh
gcloud config set project "$PROJECT"
gcloud services enable compute.googleapis.com
gcloud compute addresses describe cq-ip --region "$REGION" >/dev/null 2>&1 || gcloud compute addresses create cq-ip --region "$REGION" --network-tier STANDARD
IP=$(gcloud compute addresses describe cq-ip --region "$REGION" --format='value(address)')
gcloud compute firewall-rules describe cq-web >/dev/null 2>&1 || gcloud compute firewall-rules create cq-web --allow tcp:80,tcp:443 --target-tags cq-web --description "CyberQuest site"
gcloud compute instances create cyberquest \
  --zone "$ZONE" --machine-type e2-medium \
  --image-family debian-12 --image-project debian-cloud \
  --boot-disk-size 30GB --boot-disk-type pd-balanced --network-tier STANDARD \
  --address "$IP" --tags cq-web \
  --metadata-from-file startup-script=vm-startup.sh \
  --metadata "cq-domain=${DOMAIN}${SSH_PUB:+,ssh-keys=cqadmin:$SSH_PUB}"
# daily disk snapshot, 7 kept (~$0.5–1/month)
gcloud compute resource-policies describe cq-daily --region "$REGION" >/dev/null 2>&1 || \
  gcloud compute resource-policies create snapshot-schedule cq-daily --region "$REGION" --max-retention-days 7 --daily-schedule --start-time 22:00
gcloud compute disks add-resource-policies cyberquest --zone "$ZONE" --resource-policies cq-daily
echo "Server IP: $IP  (first boot installs everything in ~3–5 min: sudo tail -f /var/log/cq-startup.log)"
