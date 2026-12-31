USER_GROUP_PREFIX = "user"


def user_group_name(user_id):
    return f"{USER_GROUP_PREFIX}.{user_id}"
