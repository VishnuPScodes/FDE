---
title: "Describe your cloud in code"
week: 8
module: terraform-basics
voice: zoya
---

## Stop clicking

Clicking around the AWS console works once. It breaks when a second person repeats the steps, or you need the same setup again for a test team. With Terraform you write what you want in plain text files. It compares that with what exists and makes the cloud match.

A resource block says "I want this thing to exist":

    resource "aws_s3_bucket" "logs" {
      bucket = "fde-mumbai-logs-2026"
    }

The first label is the type, the second your own name for it. Other blocks point at it as `aws_s3_bucket.logs.id`, and then Terraform knows to build the bucket first.

Variables let one file serve many setups. Write `variable "env"` with a default, use it inside text as `"fde-${var.env}-assets"`, and set it in `terraform.tfvars` if you like. An output block prints a value you care about, such as an ARN.

The daily loop: `terraform init` once to download the AWS plugin, `terraform plan` to preview, `terraform apply` to do it. What it built is remembered in a state file.

Read the plan like a bill before you pay it. `+` means create, `~` change in place, `-` destroy, and `-/+` destroy and create again. Some arguments, such as a server's AMI or a bucket's name, cannot change on a live thing. The plan marks them "forces replacement". A replaced server gets a new id and loses its disk.

Drift is when someone edits a resource by hand in the console. The next plan shows the difference. Apply to put it back, or change the file if the edit was right.

The simulator keeps a pretend AWS account in your browser. Nothing real is created and no bill arrives.
