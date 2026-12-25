---
title: "AWS core: storage, identity, network, servers"
week: 8
module: aws-core
voice: zoya
---

## Renting computers

AWS rents you computers and services by the hour or the gigabyte. I learned two habits the expensive way: lock things down, and switch off what you don't use. These levels use a safe copy of AWS in Mumbai (`ap-south-1`). Nothing real is created or billed.

## The aws command

Every command looks like `aws <service> <action> --options`. `--query Vpc.VpcId` picks one part of the answer and `--output text` prints it plainly, so you can keep it in a shell variable:

    VPC=$(aws ec2 create-vpc --cidr-block 10.0.0.0/16 --query Vpc.VpcId --output text)
    aws ec2 create-subnet --vpc-id $VPC --cidr-block 10.0.1.0/24

## S3 buckets

A bucket holds files. Names are shared worldwide, and outside us-east-1 you must say where the bucket lives:

    aws s3api create-bucket --bucket fde-invoices-mumbai \
      --create-bucket-configuration LocationConstraint=ap-south-1

Block Public Access has four switches. Turn all four on unless you truly want a public website, because open buckets are a common cause of leaks. Versioning lets you recover an overwritten file.

## IAM: who can do what

A user is a person or program. A policy lists statements, each with an Effect (Allow or Deny), Actions and Resources. Least privilege means giving only what is needed: a report reader does not get `AmazonS3FullAccess`.

    {"Version":"2012-10-17","Statement":[
      {"Effect":"Allow","Action":"s3:GetObject","Resource":"arn:aws:s3:::fde-reports-mumbai/*"},
      {"Effect":"Allow","Action":"s3:ListBucket","Resource":"arn:aws:s3:::fde-reports-mumbai"}]}

`ListBucket` applies to the bucket, `GetObject` to the files inside (`/*`).

IAM is a strict doorman. Everything is denied by default. An Allow opens something. An explicit Deny always wins, whatever else allows it. When you're blocked, ask:

    aws iam simulate-principal-policy \
      --policy-source-arn arn:aws:iam::123456789012:user/intern \
      --action-names s3:PutObject \
      --resource-arns arn:aws:s3:::fde-reports-mumbai/uploads/a.csv

It answers `allowed`, `implicitDeny` (nothing allowed it) or `explicitDeny` (a Deny matched). Then find that Deny in the policies.

## VPC and security groups

A VPC is your private network, such as `10.0.0.0/16`. Subnets are slices, such as `10.0.1.0/24`, each in one Availability Zone. Use two zones so one outage doesn't stop you. A subnet is public when its route table sends `0.0.0.0/0` to an internet gateway, otherwise private. Databases go in private ones.

A security group is a server's firewall: only listed inbound traffic gets in. `0.0.0.0/0` is the whole internet, fine for web ports 80 and 443. A `/32` is one address, right for SSH (port 22) from your office. Never open 22 to `0.0.0.0/0`. Bots find it in minutes.

## EC2, cost and tags

    aws ec2 run-instances --image-id ami-0abcdef1234567890 --instance-type t3.micro \
      --subnet-id $SUBNET --security-group-ids $SG \
      --tag-specifications 'ResourceType=instance,Tags=[{Key=Name,Value=fde-web-1}]'

A `t3.micro` left on all month costs about ₹650, an `m5.xlarge` about ten times that. Stopping ends the hourly charge, but the disk still costs a little. Terminating deletes the instance and its disk. Idle NAT gateways (about ₹3,400 a month) and unused Elastic IPs bill too. The Console panel shows the monthly estimate in rupees.

Tags are Key and Value labels such as `Project=fde-learning`. They show who owns what and let finance group the bill. Add them later with `aws ec2 create-tags --resources <ids> --tags Key=Env,Value=dev`.

Before changing anything, run `aws sts get-caller-identity`, check the region, and read errors fully. AWS names the action and resource it denied.
